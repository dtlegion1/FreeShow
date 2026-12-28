export interface VideoPsalmVerse {
    Tag?: string | number
    ID?: number
    Text?: string
}

export interface VideoPsalmSong {
    Guid?: string
    IsCompressed?: number
    IsSearchable?: number
    VersionDate?: string
    Text?: string
    ID?: number | string
    Number?: number | string
    Reference?: string
    Verses?: VideoPsalmVerse[]
    Style?: any
    Sequence?: string
    VideoDuration?: number
    VerseOrderIndex?: number
    Composer?: string
    Author?: string
    Copyright?: string
    CCLI?: string
    Theme?: string
    AudioFile?: string
    Memo1?: string
    Memo2?: string
    Memo3?: string
}

export interface VideoPsalmSongbook {
    Guid?: string
    Text?: string
    Abbreviation?: string
    Description?: string
    Songs?: VideoPsalmSong[]
}

export interface ParsedVideoPsalmSong {
    id: string
    title: string
    number: string
    author: string
    composer: string
    copyright: string
    ccli: string
    sequence: string[]
    verses: { tag: string; group: string; text: string }[]
}

export interface ParsedVideoPsalmSongbook {
    name: string
    abbreviation: string
    songs: ParsedVideoPsalmSong[]
}

const VP_GROUPS: { [key: string]: string } = {
    V: "verse",
    S: "verse",
    C: "chorus",
    R: "chorus",
    P: "pre_chorus",
    B: "bridge",
    T: "tag",
    I: "intro",
    O: "outro",
    E: "outro",
    N: "break"
}

// Some VideoPsalm exports store Tag as a numeric type instead of V1/C.
// Tag:1 is treated as chorus, matching common hymn-book exports used by EEDS.
const NUMERIC_TAGS: { [key: number]: string } = {
    0: "verse",
    1: "chorus",
    2: "bridge",
    3: "pre_chorus",
    4: "tag",
    5: "intro",
    6: "outro",
    7: "break"
}

export function stripBom(content: string): string {
    if (!content) return ""
    return content.replace(/^\uFEFF/, "").replace(/^\u00EF\u00BB\u00BF/, "")
}

export function looksLikeVideoPsalm(content: string): boolean {
    const text = stripBom(content || "").trim()
    if (!text.startsWith("{") && !text.startsWith("[")) return false
    return /(?:^|[,{\s])(?:"?Songs"?)\s*:/.test(text) && /(?:^|[,{\s])(?:"?Verses"?)\s*:/.test(text)
}

export function parseVideoPsalmSongbook(raw: string, fallbackName = ""): ParsedVideoPsalmSongbook | null {
    const parsed = parseVideoPsalmJson(raw)
    if (!parsed) return null

    const songbook = Array.isArray(parsed) ? ({ Songs: parsed } as VideoPsalmSongbook) : (parsed as VideoPsalmSongbook)
    const songs = Array.isArray(songbook.Songs) ? songbook.Songs : []
    if (!songs.length && !songbook.Text) return null

    const name = cleanText(songbook.Text || fallbackName || "VideoPsalm")
    return {
        name,
        abbreviation: cleanText(songbook.Abbreviation || ""),
        songs: songs.map((song, index) => parseSong(song, index)).filter((song) => song.verses.length || song.title)
    }
}

export function parseVideoPsalmJson(raw: string): any | null {
    const content = stripBom(String(raw || "")).trim()
    if (!content) return null

    try {
        return JSON.parse(content)
    } catch {
        // VideoPsalm files are often not valid JSON
    }

    try {
        return JSON.parse(normalizeVideoPsalmJson(content))
    } catch (err) {
        console.error("VideoPsalm parse failed:", err)
        return null
    }
}

export function normalizeVideoPsalmJson(raw: string): string {
    const input = stripBom(raw)
    let output = ""
    let inString = false
    let escaped = false

    for (let i = 0; i < input.length; i++) {
        const char = input[i]

        if (inString) {
            if (escaped) {
                output += char
                escaped = false
                continue
            }
            if (char === "\\") {
                output += char
                escaped = true
                continue
            }
            if (char === '"') {
                inString = false
                output += char
                continue
            }
            if (char === "\n") {
                output += "\\n"
                continue
            }
            if (char === "\r") continue
            if (char.charCodeAt(0) < 32) {
                output += " "
                continue
            }
            output += char
            continue
        }

        if (char === '"') {
            inString = true
            output += char
            continue
        }

        if (isIdentStart(char)) {
            let ident = char
            let j = i + 1
            while (j < input.length && isIdentPart(input[j])) {
                ident += input[j]
                j++
            }

            let k = j
            while (k < input.length && /\s/.test(input[k])) k++
            if (input[k] === ":") output += `"${ident}"`
            else output += ident

            i = j - 1
            continue
        }

        if (char.charCodeAt(0) < 32 && char !== "\n" && char !== "\t") continue
        output += char
    }

    return output
}

export function tagToGroup(tag: string | number | undefined | null): { key: string; group: string } {
    if (tag === undefined || tag === null || tag === "") return { key: "", group: "verse" }

    if (typeof tag === "number" || /^\d+$/.test(String(tag).trim())) {
        const numeric = Number(tag)
        return { key: String(numeric), group: NUMERIC_TAGS[numeric] || "verse" }
    }

    const raw = String(tag).trim()
    const letter = raw.replace(/[0-9]/g, "").toUpperCase()
    return { key: raw, group: VP_GROUPS[letter] || "verse" }
}

export function extractHymnNumber(song: VideoPsalmSong, title: string): string {
    const candidates = [song.ID, song.Number, song.Reference]
    for (const candidate of candidates) {
        const value = String(candidate ?? "").trim()
        if (!value) continue
        const hashed = value.match(/^#\s*(\d+[A-Za-z]?)$/)
        if (hashed) return hashed[1]
        if (/^\d+[A-Za-z]?$/.test(value)) return value
    }

    const fromTitle = title.match(/^\s*#\s*(\d+[A-Za-z]?)\b/) || title.match(/^\s*(\d+[A-Za-z]?)\s*[.\-:]/)
    return fromTitle ? fromTitle[1] : ""
}

export function parseSequence(sequence?: string): string[] {
    if (!sequence) return []
    return sequence
        .split(/[\s,;|]+/)
        .map((part) => part.trim())
        .filter(Boolean)
}

function parseSong(song: VideoPsalmSong, index: number): ParsedVideoPsalmSong {
    const title = cleanText(song.Text || "")
    const verses = (song.Verses || [])
        .map((verse) => {
            const text = cleanLyrics(verse.Text || "")
            if (!text) return null
            const mapped = tagToGroup(verse.Tag)
            return { tag: mapped.key, group: mapped.group, text }
        })
        .filter(Boolean) as { tag: string; group: string; text: string }[]

    return {
        id: song.Guid || `videopsalm_${index}`,
        title: title || "Unnamed",
        number: extractHymnNumber(song, title),
        author: cleanText(song.Author || ""),
        composer: cleanText(song.Composer || ""),
        copyright: cleanText(song.Copyright || ""),
        ccli: cleanText(song.CCLI || ""),
        sequence: parseSequence(song.Sequence),
        verses
    }
}

function cleanText(value: string): string {
    return String(value || "")
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/\s+/g, " ")
        .trim()
}

function cleanLyrics(value: string): string {
    return String(value || "")
        .replace(/<fNirmala UI>/gi, "")
        .replace(/<\/f>/gi, "")
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .trim()
}

function isIdentStart(char: string): boolean {
    return /[A-Za-z_]/.test(char)
}

function isIdentPart(char: string): boolean {
    return /[A-Za-z0-9_]/.test(char)
}
