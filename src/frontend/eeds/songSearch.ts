import type { ShowList } from "../../types/Show"

export function normalizeSongQuery(query: string): string {
    return (query || "").trim().replace(/^#/, "")
}

export function isHymnNumberQuery(query: string): boolean {
    return /^\d+$/.test(normalizeSongQuery(query))
}

export function firstLyricLine(text: string): string {
    return (
        (text || "")
            .split(/\r?\n/)
            .map((line) => line.trim())
            .find((line) => line.length > 0) || ""
    )
}

function normalizeText(value: string): string {
    return (value || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim()
}

export function filterShowsBySongbook(shows: ShowList[], songbookId: string): ShowList[] {
    if (!songbookId) return shows
    return shows.filter((show) => show.category === songbookId)
}

export function searchSongs(shows: ShowList[], query: string, textCache: { [id: string]: string } = {}, songbookId = ""): ShowList[] {
    const scoped = filterShowsBySongbook(shows, songbookId)
    const raw = normalizeSongQuery(query)
    if (!raw) return scoped

    const needle = normalizeText(raw)
    const numberQuery = isHymnNumberQuery(raw)

    const ranked = scoped
        .map((show) => {
            const number = String(show.quickAccess?.number || "").replace(/^#/, "")
            const title = normalizeText(show.name || "")
            const lyrics = textCache[show.id] || ""
            const firstLine = normalizeText(firstLyricLine(lyrics))
            const lyricText = normalizeText(lyrics)

            let score = 0
            if (numberQuery && number === raw) score = 100
            else if (numberQuery && number.startsWith(raw)) score = 90
            else if (title === needle) score = 85
            else if (title.startsWith(needle) || title.includes(needle)) score = 75
            else if (firstLine.startsWith(needle) || firstLine.includes(needle)) score = 65
            else if (lyricText.includes(needle)) score = 50
            else if (needle.split(" ").every((word) => title.includes(word) || firstLine.includes(word) || lyricText.includes(word) || number.includes(word))) score = 40

            return { show, score }
        })
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score || (a.show.name || "").localeCompare(b.show.name || ""))

    return ranked.map((item) => ({ ...item.show, match: item.score }))
}
