import { app } from "electron"
import fs from "fs"
import path from "path"
import { getDataFolderPath } from "../utils/files"

export type EedsBibleFile = {
    id: string
    name: string
    path: string
    content: string
    source: "bundled" | "videopsalm" | "local"
    kind: "fsb" | "json"
}

const BUNDLED_IDS = ["eeds-lsg", "eeds-kjv", "eeds-hc"]

export function collectEedsBibleFiles(): { files: EedsBibleFile[]; backupPath: string; videopsalmFolder: string } {
    const backupPath = backupSyncedSettings()
    const files: EedsBibleFile[] = []

    bundledBiblePaths().forEach((filePath) => {
        const file = readBibleFile(filePath, "bundled")
        if (file) files.push(file)
    })

    const videopsalmFolder = findVideoPsalmBiblesFolder()
    if (videopsalmFolder) {
        readFolderSafe(videopsalmFolder).forEach((name) => {
            if (name.toLowerCase().endsWith(".ignore")) return
            const filePath = path.join(videopsalmFolder, name)
            const lower = name.toLowerCase()
            if (lower.endsWith(".json") || lower.endsWith(".fsb")) {
                const file = readBibleFile(filePath, "videopsalm")
                if (file) files.push(file)
            }
        })
    }

    const localFolder = getDataFolderPath("scriptures")
    ;["hc.fsb", "eeds-hc.fsb", "Haitian Creole Bible.fsb"].forEach((name) => {
        const filePath = path.join(localFolder, name)
        const file = readBibleFile(filePath, "local")
        if (file) files.push(file)
    })

    return { files, backupPath, videopsalmFolder }
}

function bundledBiblePaths(): string[] {
    const roots = [path.join(app.getAppPath(), "public", "bibles"), path.join(process.cwd(), "public", "bibles"), path.join(__dirname, "..", "..", "public", "bibles"), path.join(process.resourcesPath || "", "public", "bibles")]
    const found: string[] = []
    BUNDLED_IDS.forEach((id) => {
        for (const root of roots) {
            const filePath = path.join(root, `${id}.fsb`)
            if (fs.existsSync(filePath)) {
                found.push(filePath)
                break
            }
        }
    })
    return found
}

function findVideoPsalmBiblesFolder(): string {
    const candidates = [path.join("C:", "Users", "Public", "Documents", "VideoPsalm", "Bibles"), path.join(app.getPath("documents"), "VideoPsalm", "Bibles"), path.join(app.getPath("home"), "Documents", "VideoPsalm", "Bibles")]
    return candidates.find((folder) => fs.existsSync(folder)) || ""
}

function readBibleFile(filePath: string, source: EedsBibleFile["source"]): EedsBibleFile | null {
    try {
        if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return null
        const content = fs.readFileSync(filePath, "utf8")
        if (!content.trim()) return null
        const ext = path.extname(filePath).toLowerCase()
        const name = path.basename(filePath)
        let id = ""
        if (ext === ".fsb") {
            try {
                const parsed = JSON.parse(content)
                id = Array.isArray(parsed) ? String(parsed[0] || "") : ""
            } catch {
                id = ""
            }
        }
        return { id, name, path: filePath, content, source, kind: ext === ".fsb" ? "fsb" : "json" }
    } catch (err) {
        console.error("Could not read Bible file:", filePath, err)
        return null
    }
}

function backupSyncedSettings(): string {
    try {
        const settingsPath = path.join(getDataFolderPath("userData"), "settings_synced.json")
        const source = fs.existsSync(settingsPath) ? settingsPath : ""
        if (!source) return ""
        const backupPath = source.replace(/settings_synced\.json$/i, "settings_synced.eeds-bibles-backup.json")
        if (!fs.existsSync(backupPath)) fs.copyFileSync(source, backupPath)
        return backupPath
    } catch (err) {
        console.error("Could not back up settings before Bible import:", err)
        return ""
    }
}

function readFolderSafe(folder: string): string[] {
    try {
        return fs.readdirSync(folder)
    } catch {
        return []
    }
}
