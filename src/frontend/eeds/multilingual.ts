import type { BibleContent } from "../../types/Scripture"
import { localizedBookName } from "./bibleLookup"

export const EEDS_MULTILINGUAL_COLLECTION_ID = "eeds-multilingual"
export const EEDS_BIBLE_IDS = {
    lsg: "eeds-lsg",
    hc: "eeds-hc",
    kjv: "eeds-kjv"
} as const

export type MultilingualLanguageStyle = {
    id: string
    fontFamily: string
    fontSize: number
    color: string
    bold: boolean
    italic: boolean
}

export type MultilingualSettings = {
    enabled: boolean
    defaultsApplied: boolean
    versions: MultilingualLanguageStyle[]
    versesPerSlide: number
    showVerseNumbers: boolean
    referencePosition: "top" | "bottom"
    showVersionNames: boolean
    missingNotice: string
}

export const DEFAULT_LANGUAGE_STYLE: Omit<MultilingualLanguageStyle, "id"> = {
    fontFamily: "Candara",
    fontSize: 70,
    color: "#FFFFFF",
    bold: true,
    italic: false
}

export const DEFAULT_MULTILINGUAL_IDS = [EEDS_BIBLE_IDS.lsg, EEDS_BIBLE_IDS.hc, EEDS_BIBLE_IDS.kjv]

export const MULTILINGUAL_PRESETS: { id: string; ids: string[] }[] = [
    { id: "fr_ht_en", ids: [EEDS_BIBLE_IDS.lsg, EEDS_BIBLE_IDS.hc, EEDS_BIBLE_IDS.kjv] },
    { id: "fr_ht", ids: [EEDS_BIBLE_IDS.lsg, EEDS_BIBLE_IDS.hc] },
    { id: "ht_en", ids: [EEDS_BIBLE_IDS.hc, EEDS_BIBLE_IDS.kjv] },
    { id: "fr_en", ids: [EEDS_BIBLE_IDS.lsg, EEDS_BIBLE_IDS.kjv] },
    { id: "fr", ids: [EEDS_BIBLE_IDS.lsg] },
    { id: "ht", ids: [EEDS_BIBLE_IDS.hc] },
    { id: "en", ids: [EEDS_BIBLE_IDS.kjv] }
]

export function defaultVersionStyle(id: string): MultilingualLanguageStyle {
    return { id, ...DEFAULT_LANGUAGE_STYLE }
}

export function defaultMultilingualSettings(): MultilingualSettings {
    return {
        enabled: true,
        defaultsApplied: false,
        versions: DEFAULT_MULTILINGUAL_IDS.map(defaultVersionStyle),
        versesPerSlide: 1,
        showVerseNumbers: false,
        referencePosition: "top",
        showVersionNames: true,
        missingNotice: ""
    }
}

export function normalizeMultilingualSettings(raw: any): MultilingualSettings {
    const defaults = defaultMultilingualSettings()
    const versions = Array.isArray(raw?.versions) ? raw.versions : defaults.versions
    const seen = new Set<string>()
    const cleaned: MultilingualLanguageStyle[] = []
    versions.forEach((version: any) => {
        const id = String(version?.id || "")
        if (!id || seen.has(id) || cleaned.length >= 3) return
        seen.add(id)
        cleaned.push({
            id,
            fontFamily: String(version.fontFamily || DEFAULT_LANGUAGE_STYLE.fontFamily),
            fontSize: clamp(Number(version.fontSize) || DEFAULT_LANGUAGE_STYLE.fontSize, 24, 140),
            color: String(version.color || DEFAULT_LANGUAGE_STYLE.color),
            bold: version.bold !== false,
            italic: version.italic === true
        })
    })

    return {
        enabled: raw?.enabled !== false,
        defaultsApplied: raw?.defaultsApplied === true,
        versions: cleaned.length ? cleaned : defaults.versions,
        versesPerSlide: clamp(Number(raw?.versesPerSlide) || (cleaned.length > 1 ? 1 : 3), 1, 4),
        showVerseNumbers: raw?.showVerseNumbers === true,
        referencePosition: raw?.referencePosition === "bottom" ? "bottom" : "top",
        showVersionNames: raw?.showVersionNames !== false,
        missingNotice: String(raw?.missingNotice || "")
    }
}

export function isCustomScriptureCollection(tabId: string, scriptureMap: { [key: string]: any }): boolean {
    if (!tabId || tabId === EEDS_MULTILINGUAL_COLLECTION_ID || tabId === "eeds-bilingual") return false
    return !!scriptureMap[tabId]?.collection
}

export function multilingualTemplateId(count: number): string {
    const n = clamp(count, 1, 3)
    return `eeds_scripture_${n}`
}

export function uniqueVersionIds(ids: string[], max = 3): string[] {
    const seen = new Set<string>()
    const result: string[] = []
    ids.forEach((id) => {
        if (!id || seen.has(id) || result.length >= max) return
        seen.add(id)
        result.push(id)
    })
    return result
}

export function moveVersion(ids: string[], index: number, direction: -1 | 1): string[] {
    const next = [...ids]
    const target = index + direction
    if (index < 0 || target < 0 || index >= next.length || target >= next.length) return next
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    return next
}

export function verseBaseId(verse: number | string): number {
    return Number(String(verse).split("_")[0]) || 0
}

export function verseHasText(text: string | undefined | null): boolean {
    const value = String(text || "")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .trim()
    return !!value && value !== "/"
}

export function sharedVerseCoordinates(contents: BibleContent[]): { chapter: number | string; verse: number | string }[] {
    const first = contents.find((content) => content?.chapters?.length)
    if (!first) return []

    const coords: { chapter: number | string; verse: number | string }[] = []
    first.chapters.forEach((chapter, chapterIndex) => {
        const verses = first.activeVerses?.[chapterIndex] || []
        verses.forEach((verse) => coords.push({ chapter, verse }))
    })
    return coords
}

export function languageTextForVerse(content: BibleContent | undefined, chapter: number | string, verse: number | string): string {
    if (!content) return ""
    const chapterIndex = content.chapters?.findIndex((value) => value == chapter) ?? -1
    if (chapterIndex < 0) return ""
    const verses = content.verses?.[chapterIndex] || {}
    return verses[verse as any] || verses[String(verse)] || ""
}

export function skipMissingLanguages<T extends { text: string }>(languages: T[]): T[] {
    return languages.filter((language) => verseHasText(language.text))
}

export function versePresentInAnyLanguage(contents: BibleContent[], chapter: number | string, verse: number | string): boolean {
    return contents.some((content) => verseHasText(languageTextForVerse(content, chapter, verse)))
}

export function maxCharsForLanguages(languageCount: number): number {
    if (languageCount >= 3) return 190
    if (languageCount === 2) return 260
    return 420
}

export function splitTextIntoAlignedParts(text: string, parts: number): string[] {
    const clean = String(text || "").trim()
    if (parts <= 1) return [clean]
    if (!verseHasText(clean)) return Array.from({ length: parts }, () => "")

    const words = clean.split(/\s+/).filter(Boolean)
    if (words.length < parts || clean.length < 40) {
        return [clean, ...Array.from({ length: parts - 1 }, () => "")]
    }

    const target = Math.ceil(clean.length / parts)
    const result: string[] = []
    let remaining = clean

    for (let part = 1; part < parts; part++) {
        if (!remaining) {
            result.push("")
            continue
        }
        const ideal = Math.min(remaining.length - 1, Math.max(12, target))
        const breakAt = findBreakIndex(remaining, ideal)
        result.push(remaining.slice(0, breakAt).trim())
        remaining = remaining.slice(breakAt).trim()
    }
    result.push(remaining)
    while (result.length < parts) result.push("")
    return result.slice(0, parts)
}

export function alignedSplitForLanguages(texts: string[], maxChars: number): string[][] {
    const present = texts.map((text) => String(text || "").trim())
    const longest = Math.max(0, ...present.map((text) => text.length))
    const parts = Math.max(1, Math.ceil(longest / Math.max(40, maxChars)))
    if (parts === 1) return present.map((text) => [text])
    return present.map((text) => splitTextIntoAlignedParts(text, parts))
}

export function groupVersesByCount<T>(verses: T[], perSlide: number): T[][] {
    const size = clamp(perSlide, 1, 4)
    const groups: T[][] = []
    for (let i = 0; i < verses.length; i += size) groups.push(verses.slice(i, i + size))
    return groups
}

export function groupVersesCheckingAllLanguages(verses: { chapter: number | string; verse: number | string }[], contents: BibleContent[], perSlide: number, maxChars: number): { chapter: number | string; verse: number | string }[][] {
    const limit = clamp(perSlide, 1, 4)
    const groups: { chapter: number | string; verse: number | string }[][] = []
    let current: { chapter: number | string; verse: number | string }[] = []

    verses.forEach((verse) => {
        if (!current.length) {
            current = [verse]
            return
        }
        const proposed = [...current, verse]
        const fitsCount = proposed.length <= limit
        const fitsText = contents.every((content) => {
            const length = proposed.reduce((sum, item) => sum + languageTextForVerse(content, item.chapter, item.verse).length, 0)
            return length <= maxChars
        })
        if (fitsCount && fitsText) current = proposed
        else {
            groups.push(current)
            current = [verse]
        }
    })
    if (current.length) groups.push(current)
    return groups
}

export function buildMultilingualReference(options: { bookId: number | string; language: string; fallbackBook?: string; chapters: (number | string)[]; verses: (number | string)[][]; divider?: string }): string {
    const divider = options.divider || ":"
    const book = localizedBookName(options.bookId, options.language) || options.fallbackBook || ""
    const ranges: string[] = []
    options.chapters.forEach((chapter, index) => {
        const verses = (options.verses[index] || []).map((verse) => String(verse).split("_")[0]).filter(Boolean)
        if (!verses.length) return
        const unique = [...new Set(verses)]
        const range = unique.length === 1 ? unique[0] : `${unique[0]}-${unique[unique.length - 1]}`
        ranges.push(`${chapter}${divider}${range}`)
    })
    return `${book} ${ranges.join(" ; ")}`.trim()
}

export function versionAbbreviation(id: string, name = "", metadataAbbr = ""): string {
    if (metadataAbbr) return metadataAbbr
    if (id === EEDS_BIBLE_IDS.lsg) return "LSG"
    if (id === EEDS_BIBLE_IDS.hc) return "HC"
    if (id === EEDS_BIBLE_IDS.kjv) return "KJV"
    const cleaned = (name || id).replace(/\([^)]*\)/g, "").trim()
    if (!cleaned) return id
    if (cleaned.split(/\s+/).length === 1) return cleaned.slice(0, 4).toUpperCase()
    return cleaned
        .split(/\s+/)
        .map((part) => part[0] || "")
        .join("")
        .toUpperCase()
}

export function languageStyleCss(style: MultilingualLanguageStyle, scale = 1): string {
    const size = Math.max(24, Math.round(style.fontSize * scale))
    const family = style.fontFamily || "Candara, Segoe UI, Arial, sans-serif"
    return `font-family: ${family};font-size: ${size}px;color: ${style.color || "#FFFFFF"};font-weight: ${style.bold ? "bold" : "normal"};font-style: ${style.italic ? "italic" : "normal"};`
}

function findBreakIndex(text: string, ideal: number): number {
    const windowStart = Math.max(8, ideal - 40)
    const windowEnd = Math.min(text.length - 8, ideal + 40)
    const punctuation = /[.!?;:]["')\]]?\s/g
    let best = -1
    let match: RegExpExecArray | null
    while ((match = punctuation.exec(text))) {
        const index = match.index + match[0].length
        if (index >= windowStart && index <= windowEnd) best = index
    }
    if (best > 0) return best

    const comma = text.lastIndexOf(", ", ideal)
    if (comma >= windowStart) return comma + 2

    const space = text.lastIndexOf(" ", ideal)
    if (space >= 8) return space + 1
    return Math.min(text.length - 1, Math.max(1, ideal))
}

function clamp(value: number, min: number, max: number): number {
    if (!Number.isFinite(value)) return min
    return Math.min(max, Math.max(min, value))
}
