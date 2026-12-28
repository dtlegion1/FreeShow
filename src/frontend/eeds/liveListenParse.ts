export type LiveListenMode = "suggest" | "auto"

export type LiveTranscripts = {
    en: string
    fr: string
    ht: string
}

export type LiveSuggestion = {
    id: string
    reference: string
    text: string
    language: string
    confidence: number | null
    status: string
}

export type LiveAgendaItem = {
    type: "song" | "scripture" | "section" | "item"
    title: string
    number: string
    reference: string
    songbook: string
}

export type LiveAgenda = {
    id: string
    name: string
    date: string
    items: LiveAgendaItem[]
}

export const DEFAULT_EEDS_BASE_URL = "http://192.168.1.148:8095"
export const EEDS_TAILSCALE_URL = "https://eeds-docker.tail974824.ts.net:8447"

export function normalizeMode(value: any): LiveListenMode {
    const raw = String(value || "")
        .trim()
        .toLowerCase()
    if (["auto", "auto-present", "autopresent", "automatic", "present"].includes(raw)) return "auto"
    return "suggest"
}

export function parseLiveState(payload: any): { mode: LiveListenMode; transcripts: LiveTranscripts; suggestions: LiveSuggestion[]; live: boolean } {
    const data = unwrap(payload)
    return {
        mode: normalizeMode(data.mode || data.presentationMode || data.presentation_mode),
        transcripts: parseTranscripts(data),
        suggestions: parseSuggestions(data.queue || data.suggestions || data.verses || data.detected || data.items),
        live: data.live !== false && data.listening !== false
    }
}

export function parseTranscripts(payload: any): LiveTranscripts {
    const data = unwrap(payload)
    const transcripts = data.transcripts || data.transcript || data.snippets || data.languages || data
    return {
        en: pickTranscript(transcripts, ["en", "english", "en-US", "en_US"]),
        fr: pickTranscript(transcripts, ["fr", "french", "francais", "français", "fr-FR"]),
        ht: pickTranscript(transcripts, ["ht", "ht-HT", "creole", "haitian", "kreyol", "kreyòl", "hat"])
    }
}

export function parseSuggestions(queue: any): LiveSuggestion[] {
    if (!queue) return []
    const list = Array.isArray(queue) ? queue : Array.isArray(queue.items) ? queue.items : []
    return list
        .map((item: any, index: number) => {
            if (!item) return null
            if (typeof item === "string") {
                return { id: String(index), reference: item, text: "", language: "", confidence: null, status: "pending" }
            }
            const reference = String(item.reference || item.ref || item.verse || item.citation || item.title || "").trim()
            if (!reference && !item.text && !item.snippet) return null
            return {
                id: String(item.id ?? item.queueId ?? item.queue_id ?? index),
                reference: reference || String(item.text || item.snippet || ""),
                text: String(item.text || item.snippet || item.verseText || item.verse_text || ""),
                language: String(item.language || item.lang || ""),
                confidence: item.confidence === undefined || item.confidence === null ? null : Number(item.confidence),
                status: String(item.status || "pending")
            }
        })
        .filter(Boolean) as LiveSuggestion[]
}

export function parseAgendas(payload: any): LiveAgenda[] {
    const data = unwrap(payload)
    const list = Array.isArray(data) ? data : Array.isArray(data.agendas) ? data.agendas : Array.isArray(data.items) ? data.items : Array.isArray(data.results) ? data.results : []
    return list.map((agenda: any, index: number) => parseAgenda(agenda, index)).filter((agenda: LiveAgenda) => agenda.items.length || agenda.name)
}

export function parseAgenda(agenda: any, index = 0): LiveAgenda {
    const data = unwrap(agenda)
    const items = data.items || data.songs || data.entries || data.agenda || data.list || []
    return {
        id: String(data.id ?? data.agendaId ?? data.agenda_id ?? index),
        name: String(data.name || data.title || data.service || `Agenda ${index + 1}`),
        date: String(data.date || data.serviceDate || data.service_date || ""),
        items: (Array.isArray(items) ? items : []).map(parseAgendaItem).filter((item: LiveAgendaItem) => item.title || item.reference || item.number)
    }
}

export function parseLiveMessage(payload: any): { transcripts?: LiveTranscripts; suggestions?: LiveSuggestion[]; suggestion?: LiveSuggestion; mode?: LiveListenMode; autoPresent?: LiveSuggestion } {
    const data = unwrap(payload)
    const type = String(data.type || data.event || data.kind || "").toLowerCase()
    const result: { transcripts?: LiveTranscripts; suggestions?: LiveSuggestion[]; suggestion?: LiveSuggestion; mode?: LiveListenMode; autoPresent?: LiveSuggestion } = {}

    if (data.mode || data.presentationMode) result.mode = normalizeMode(data.mode || data.presentationMode)
    if (data.transcripts || data.transcript || data.en || data.fr || data.ht || data.english || data.french || data.creole) result.transcripts = parseTranscripts(data)
    if (data.queue || data.suggestions) result.suggestions = parseSuggestions(data.queue || data.suggestions)

    const suggestionSource = data.suggestion || data.verse || data.detection || (type.includes("verse") || type.includes("suggest") || type.includes("detect") ? data : null)
    if (suggestionSource && (suggestionSource.reference || suggestionSource.ref || suggestionSource.verse)) {
        const parsed = parseSuggestions([suggestionSource])[0]
        if (parsed) {
            result.suggestion = parsed
            if (type.includes("auto") || data.autoPresent || data.auto_present || data.present) result.autoPresent = parsed
        }
    }

    return result
}

function parseAgendaItem(item: any): LiveAgendaItem {
    if (typeof item === "string") {
        const scripture = looksLikeScripture(item)
        return { type: scripture ? "scripture" : "song", title: item, number: extractNumber(item), reference: scripture ? item : "", songbook: "" }
    }

    const title = String(item.title || item.name || item.song || item.text || item.label || "").trim()
    const reference = String(item.reference || item.ref || item.verse || item.scripture || "").trim()
    const number = String(item.number || item.hymn || item.songNumber || item.song_number || extractNumber(title) || "").replace(/^#/, "")
    const rawType = String(item.type || item.kind || "").toLowerCase()
    let type: LiveAgendaItem["type"] = "item"
    if (rawType.includes("scripture") || rawType.includes("bible") || rawType.includes("verse") || reference) type = "scripture"
    else if (rawType.includes("section") || rawType.includes("header")) type = "section"
    else if (rawType.includes("song") || rawType.includes("hymn") || number || title) type = "song"

    return {
        type,
        title: title || reference || (number ? `#${number}` : ""),
        number,
        reference,
        songbook: String(item.songbook || item.book || item.category || "")
    }
}

function unwrap(payload: any) {
    if (!payload || typeof payload !== "object") return {}
    if (payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)) return { ...payload, ...payload.data }
    return payload
}

function pickTranscript(source: any, keys: string[]): string {
    if (!source) return ""
    if (typeof source === "string") return source
    for (const key of keys) {
        const value = source[key]
        if (!value) continue
        if (typeof value === "string") return value
        if (typeof value.text === "string") return value.text
        if (typeof value.snippet === "string") return value.snippet
        if (typeof value.transcript === "string") return value.transcript
    }
    return ""
}

function looksLikeScripture(value: string) {
    return /\b(?:[1-3]\s*)?[A-Za-zÀ-ÿ]+\s+\d+[:.]\d+/.test(value)
}

function extractNumber(value: string) {
    const match = String(value || "").match(/#\s*(\d+[A-Za-z]?)/) || String(value || "").match(/^\s*(\d+[A-Za-z]?)\b/)
    return match ? match[1] : ""
}
