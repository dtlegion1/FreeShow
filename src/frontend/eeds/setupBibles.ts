import { get } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import { formatToFileName } from "../components/helpers/show"
import { requestMain } from "../IPC/main"
import { scriptures, scripturesCache } from "../stores"
import { ensureEedsScriptureTemplates } from "../utils/createData"
import { applyDefaultMultilingualIfNeeded } from "./multilingualApply"
import { EEDS_BIBLE_IDS } from "./multilingual"
import { bibleLanguageFromName, convertVideoPsalmBible, looksLikeVideoPsalmBible, stableBibleId } from "./videopsalmBible"

type BibleFile = {
    id: string
    name: string
    path: string
    content: string
    source: "bundled" | "videopsalm" | "local"
    kind: "fsb" | "json"
}

let setupStarted = false

export async function setupEedsBibles() {
    if (setupStarted) return
    setupStarted = true

    try {
        const result = await requestMain(Main.EEDS_BIBLES_SETUP)
        const files: BibleFile[] = result?.files || []
        files.forEach((file) => importBibleFile(file))
        ensureEedsScriptureTemplates()
        applyDefaultMultilingualIfNeeded(Object.keys(get(scriptures)))
    } catch (err) {
        console.error("EEDS Bible setup failed:", err)
        setupStarted = false
    }
}

export function importBibleFile(file: BibleFile) {
    if (file.kind === "fsb") return importFsbContent(file)
    if (file.kind === "json" && looksLikeVideoPsalmBible(file.content)) return importVideoPsalmBible(file)
    return false
}

function importFsbContent(file: BibleFile) {
    let parsed: any = null
    try {
        parsed = JSON.parse(file.content)
    } catch (err) {
        console.error("Could not parse Bible file:", file.path, err)
        return false
    }

    const id = String((Array.isArray(parsed) ? parsed[0] : "") || file.id || "")
    const bible = Array.isArray(parsed) ? parsed[1] : parsed
    if (!id || !bible?.books) return false
    if (get(scriptures)[id] && get(scripturesCache)[id]?.books) return true

    registerBible(id, bible)
    return true
}

function importVideoPsalmBible(file: BibleFile) {
    const language = bibleLanguageFromName(file.name)
    const id = stableBibleId(file.name, language)
    if (!id) return false
    if (get(scriptures)[id] && get(scripturesCache)[id]?.books) return true

    const converted = convertVideoPsalmBible(file.content, id, language)
    if (!converted) return false
    registerBible(id, converted)
    return true
}

function registerBible(id: string, bible: any) {
    const name = formatToFileName(bible.name || id)
    scripturesCache.update((cache) => {
        cache[id] = bible
        return cache
    })
    scriptures.update((all) => {
        all[id] = {
            ...(all[id] || {}),
            name,
            id,
            metadata: {
                ...(all[id]?.metadata || {}),
                ...(bible.metadata || {}),
                language: bible.metadata?.language || all[id]?.metadata?.language || languageForId(id)
            },
            copyright: bible.copyright || all[id]?.copyright || ""
        }
        return all
    })
}

function languageForId(id: string) {
    if (id === EEDS_BIBLE_IDS.lsg) return "fr"
    if (id === EEDS_BIBLE_IDS.hc) return "ht"
    if (id === EEDS_BIBLE_IDS.kjv) return "en"
    return ""
}
