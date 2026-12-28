import Database from "better-sqlite3"
import fs from "fs"
import os from "os"
import path, { join } from "path"
import protobufjs from "protobufjs"
// @ts-ignore (strange Rollup TS build problem, suddenly not realizing that the decleration exists)
import MDBReader from "mdb-reader"
// @ts-ignore
import WordExtractor from "word-extractor"
import { ToMain } from "../../types/IPC/ToMain"
import { sendToMain } from "../IPC/main"
import { pptToShow } from "../output/ppt/pptToShow"
import { asyncPool, doesPathExist, getDataFolderPath, getExtension, readFileAsync, readFileBufferAsync, toUnix } from "../utils/files"
import { detectFileType } from "./bibleDetecter"
import { filePathHashCode } from "./thumbnails"
import { decompressZip, decompressZipStream, isZip } from "./zip"

type FileData = { content: Buffer | string | object; path?: string; name?: string; extension?: string }

const specialImports = {
    powerpoint: async (files: string[]) => {
        sendToMain(ToMain.ALERT, "popup.importing")

        const data: FileData[] = []
        for await (const filePath of files) {
            const json = await pptToShow(filePath)
            if (json) data.push({ name: getFileName(filePath), content: json })
        }

        return data
    },
    word: async (files: string[]) => {
        const data: FileData[] = []

        // https://www.npmjs.com/package/word-extractor
        const extractor = new WordExtractor()
        for await (const filePath of files) {
            try {
                const extracted = await extractor.extract(filePath)
                data.push({ name: getFileName(filePath), content: extracted.getBody() })
            } catch (err) {
                console.error(`Error importing Word file "${filePath}":`, err)
            }
        }

        return data
    },
    pdf: (files: string[]) => files,
    powerkey: (files: string[]) => files,
    sqlite: async (files: string[]) => {
        const data: FileData[] = []

        for (const filePath of files) {
            try {
                const db = new Database(filePath, { readonly: true })
                const tables: { [key: string]: any[] } = {}

                // Get all table names
                const tableNames = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]

                // Get all data from each table
                for (const { name } of tableNames) {
                    tables[name] = db.prepare(`SELECT * FROM \`${name}\``).all()
                }

                db.close()
                data.push({ content: tables })
            } catch (err) {
                console.error(err)
            }
        }

        return data
    },
    mdb: async (files: string[]) => {
        const data: FileData[] = []

        await asyncPool(50, files, async (filePath) => await mdbToFile(filePath))

        async function mdbToFile(filePath: string) {
            const buffer = await readFileBufferAsync(filePath)
            const reader = new MDBReader(buffer)
            const tableNames = reader.getTableNames()

            const dbData: any = {}
            for (const tableName of tableNames) {
                dbData[tableName] = reader.getTable(tableName).getData()
            }

            data.push({ content: dbData })
        }

        return data
    }
}

export async function importShow(id: string, files: string[] | null) {
    if (!files?.length) return

    let importId = id
    let data: (FileData | string)[] = []

    const sqliteFile = id === "openlp" && files.find((a) => a.endsWith(".sqlite"))
    if (sqliteFile) files = files.filter((a) => a.endsWith(".sqlite"))
    if (id === "easyworship" || id === "softprojector" || sqliteFile) importId = "sqlite"
    const mdbFile = id === "mediashout" && files.find((a) => a.endsWith(".mdb"))
    if (mdbFile) files = files.filter((a) => a.endsWith(".mdb"))
    if (mdbFile) importId = "mdb"

    if (id === "freeshow_project") {
        await importProject(files)
        return
    }
    if (id === "freeshow_template") {
        await importTemplate(files)
        return
    }
    if (id === "freeshow_overlay") {
        await importOverlay(files)
        return
    }
    if (id === "videopsalm") {
        data = await importVideoPsalmFiles(files)
        if (!data.length) return
        sendToMain(ToMain.IMPORT2, { channel: id, data })
        return
    }

    const zip = ["zip", "probundle", "vpc", "qsp"]
    const zipFiles = files.filter((a) => zip.includes(a.slice(a.lastIndexOf(".") + 1).toLowerCase()))
    if (zipFiles.length) {
        data = await decompressZip(zipFiles)
        if (data.length) {
            for (const fileData of data) {
                const customContent = await checkSpecial(fileData as FileData)
                if (customContent) (fileData as FileData).content = customContent
            }
            sendToMain(ToMain.IMPORT2, { channel: id, data })
        }
        return
    }

    if (importId in specialImports) data = await specialImports[importId as keyof typeof specialImports](files)
    else {
        // TXT | FreeShow | ProPresenter | VidoePsalm | OpenLP | OpenSong | XML Bible | Lessons.church
        await asyncPool(20, files, async (file) => {
            const batchData = await readFile(file, "utf8", id)
            data.push(batchData)
        })
    }

    if (!data.length) return

    // auto detect version
    if (id === "BIBLE") {
        data = (data as FileData[]).map((file) => ({ ...file, type: detectFileType(file.content as string) }))
    }

    sendToMain(ToMain.IMPORT2, { channel: id, data })
}

async function importVideoPsalmFiles(files: string[]) {
    const data: FileData[] = []
    for (const filePath of files) {
        await collectVideoPsalmFile(filePath, data, 0)
    }
    return data
}

async function collectVideoPsalmFile(filePath: string, data: FileData[], depth: number) {
    if (!filePath || depth > 5) return

    const extension = getExtension(filePath)
    const zipFile = await isZip(filePath)
    if (zipFile) {
        const entries = await decompressZip([filePath], true)
        for (const entry of entries) {
            const entryExt = (entry.extension || "").toLowerCase()
            const buffer = Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(String(entry.content || ""), "utf8")
            if (!buffer.length) continue

            if (isZipBuffer(buffer) || entryExt === "zip" || entryExt === "vpc") {
                if (isZipBuffer(buffer)) {
                    const tempPath = path.join(os.tmpdir(), `freeshow-videopsalm-${Date.now()}-${Math.random().toString(16).slice(2)}.${entryExt || "zip"}`)
                    try {
                        fs.writeFileSync(tempPath, buffer)
                        await collectVideoPsalmFile(tempPath, data, depth + 1)
                    } finally {
                        fs.rmSync(tempPath, { force: true })
                    }
                    continue
                }
            }

            if (entryExt && !["vpc", "json", "txt", ""].includes(entryExt)) continue

            data.push({
                content: decodeSongbookBuffer(buffer),
                name: path.basename(entry.name || filePath).replace(/\.[^.]+$/, ""),
                extension: entryExt || extension
            })
        }
        return
    }

    try {
        const buffer = await readFileBufferAsync(filePath)
        data.push({
            content: decodeSongbookBuffer(buffer),
            path: filePath,
            name: getFileName(filePath),
            extension
        })
    } catch (err) {
        console.error("Error reading VideoPsalm file:", filePath, err)
    }
}

function isZipBuffer(buffer: Buffer) {
    return buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) && (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
}

function decodeSongbookBuffer(buffer: Buffer) {
    if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) return buffer.toString("utf16le").replace(/^\uFEFF/, "")
    if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
        const swapped = Buffer.alloc(buffer.length - 2)
        for (let i = 2; i + 1 < buffer.length; i += 2) {
            swapped[i - 2] = buffer[i + 1]
            swapped[i - 1] = buffer[i]
        }
        return swapped.toString("utf16le")
    }
    return buffer.toString("utf8").replace(/^\uFEFF/, "")
}

async function readFile(filePath: string, encoding: BufferEncoding = "utf8", id?: string) {
    let content = ""

    const name: string = getFileName(filePath) || ""
    const extension: string = getExtension(filePath)

    try {
        if (id === "propresenter" && extension === "pro") content = await decodeProto(filePath)
        else content = await readFileAsync(filePath, encoding)
    } catch (err) {
        console.error("Error reading file:", (err as Error).stack)
    }

    return { content, path: filePath, name, extension }
}

const getFileName = (filePath: string) => path.basename(filePath).slice(0, path.basename(filePath).lastIndexOf("."))

// PROJECT

async function importProject(files: string[]) {
    sendToMain(ToMain.ALERT, "popup.importing")

    // some .project files are plain JSON and others are zip
    const zipFiles: string[] = []
    const jsonFiles: string[] = []
    await asyncPool(20, files, async (file) => {
        const zip = await isZip(file)
        if (zip) zipFiles.push(file)
        else jsonFiles.push(file)
    })

    const data: FileData[] = []
    await asyncPool(20, jsonFiles, async (file) => {
        data.push(await readFile(file))
    })

    const importFolder = getDataFolderPath("imports", "Projects")

    for (const zipFile of zipFiles) {
        const dataFile = await extractZipDataAndMedia(zipFile, importFolder)
        if (dataFile) data.push(dataFile)
    }

    // remove folder if no files stored
    // if (!readFolder(importFolder).length) deleteFolder(importFolder)

    // might have alerted an error, so just return if there is no data
    if (!data.length) return

    sendToMain(ToMain.IMPORT2, { channel: "freeshow_project", data })
}

// TEMPLATE

async function importTemplate(files: string[]) {
    sendToMain(ToMain.ALERT, "popup.importing")

    // some .fstemplate files are plain JSON and others are zip
    const zipFiles: string[] = []
    const jsonFiles: string[] = []
    await asyncPool(20, files, async (file) => {
        const zip = await isZip(file)
        if (zip) zipFiles.push(file)
        else jsonFiles.push(file)
    })

    const data: FileData[] = []
    await asyncPool(20, jsonFiles, async (file) => {
        data.push(await readFile(file))
    })

    const importFolder = getDataFolderPath("imports", "Templates")

    for (const zipFile of zipFiles) {
        const dataFile = await extractZipDataAndMedia(zipFile, importFolder)
        if (dataFile) data.push(dataFile)
    }

    sendToMain(ToMain.IMPORT2, { channel: "freeshow_template", data })
}

// OVERLAY

async function importOverlay(files: string[]) {
    sendToMain(ToMain.ALERT, "popup.importing")

    // some .fsoverlay files are plain JSON and others are zip
    const zipFiles: string[] = []
    const jsonFiles: string[] = []
    await asyncPool(20, files, async (file) => {
        const zip = await isZip(file)
        if (zip) zipFiles.push(file)
        else jsonFiles.push(file)
    })

    const data: FileData[] = []
    await asyncPool(20, jsonFiles, async (file) => {
        data.push(await readFile(file))
    })

    const importFolder = getDataFolderPath("imports", "Overlays")

    for (const zipFile of zipFiles) {
        const dataFile = await extractZipDataAndMedia(zipFile, importFolder)
        if (dataFile) data.push(dataFile)
    }

    sendToMain(ToMain.IMPORT2, { channel: "freeshow_overlay", data })
}

/// ZIP ///

async function extractZipDataAndMedia(filePath: string, importFolder: string) {
    const initialData = await decompressZip([filePath])
    const dataFile = initialData.find((a) => a.name === "data.json")
    if (!dataFile) return

    let content = dataFile.content as string
    const dataContent = JSON.parse(content)

    const filePathMap = new Map<string, string>()
    const replacedMedia: { [key: string]: string } = {}

    dataContent.files?.forEach((rawPath: string) => {
        if (!rawPath || typeof rawPath !== "string") return
        if (rawPath.startsWith("data:") || rawPath.startsWith("http://") || rawPath.startsWith("https://") || rawPath.startsWith("blob:") || rawPath.startsWith("freeshow-protected://")) return

        // check if path already exists on the system
        if (doesPathExist(rawPath)) return

        const unixPath = toUnix(rawPath)
        const extension = path.posix.extname(unixPath)
        const fileName = path.posix.basename(unixPath)
        const hashedFileName = `${path.posix.basename(unixPath, extension)}__${filePathHashCode(rawPath)}${extension}`

        // get file path hash to prevent the same file importing multiple times
        // this also ensures files with the same name don't get overwritten
        const ext = path.posix.extname(fileName)
        const pathHash = `${path.posix.basename(unixPath, ext)}_${filePathHashCode(unixPath)}${ext}`
        const newMediaPath = path.posix.join(toUnix(importFolder), pathHash)

        replacedMedia[rawPath] = newMediaPath

        if (doesPathExist(newMediaPath)) return

        // map input name to output path for file extraction
        filePathMap.set(hashedFileName, newMediaPath)
        filePathMap.set(fileName, newMediaPath)
    })

    // extract files directly to their final paths
    await decompressZipStream(filePath, true, {
        getOutputPath: (fileName: string) => filePathMap.get(fileName)
    })

    // replace files
    const escapeJSON = (value: string) => value.replace(/\\/g, "\\\\")
    Object.entries(replacedMedia).forEach(([oldPath, newPath]) => {
        const windowsPath = oldPath.replace(/\//g, "\\")
        const unixPath = oldPath.replace(/\\/g, "/")
        const escapedWindowsPath = escapeJSON(windowsPath)

        const pathVariants = [oldPath, windowsPath, unixPath, escapedWindowsPath]

        pathVariants.forEach((variant) => {
            // convert \ to \\
            const escapedPattern = variant.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")
            const replacementPath = escapeJSON(newPath)
            const regex = new RegExp(escapedPattern, "g")
            content = content.replace(regex, replacementPath)
        })
    })

    dataFile.content = content
    return dataFile
}

// PROTO
// https://greyshirtguy.com/blog/propresenter-7-file-format-part-2/
// https://github.com/greyshirtguy/ProPresenter7-Proto
// https://www.npmjs.com/package/protobufjs

async function decodeProto(filePath: string, fileContent: Buffer | null = null) {
    const dir = join(__dirname, "..", "..", "..", "public", "proto", "presentation.proto")
    const root = await protobufjs.load(dir)

    const Presentation = root.lookupType("Presentation")

    const buffer = fileContent || (await readFileBufferAsync(filePath))
    const message = Presentation.decode(buffer)

    return JSON.stringify(message)
}

async function checkSpecial(file: FileData) {
    if (file.extension === "pro" && Buffer.isBuffer(file.content)) return await decodeProto("", file.content)
    return
}
