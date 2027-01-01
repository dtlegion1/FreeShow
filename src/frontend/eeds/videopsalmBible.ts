import { parseVideoPsalmJson } from "../converters/videopsalmParser"

export type ConvertedBible = {
    id: string
    name: string
    metadata: { title: string; abbreviation: string; language: string }
    copyright: string
    books: {
        number: number
        name: string
        abbreviation: string
        chapters: { number: number; verses: { number: number; text: string }[] }[]
    }[]
}

export function looksLikeVideoPsalmBible(raw: string): boolean {
    const text = String(raw || "")
        .replace(/^\uFEFF/, "")
        .trim()
    if (!text.startsWith("{")) return false
    return /(?:^|[,{\s])(?:"?Testaments"?)\s*:/.test(text) && /(?:^|[,{\s])(?:"?Books"?)\s*:/.test(text)
}

export function convertVideoPsalmBible(raw: string, id: string, language: string): ConvertedBible | null {
    const parsed = parseVideoPsalmJson(raw)
    if (!parsed || typeof parsed !== "object") return null

    const books: ConvertedBible["books"] = []
    const testaments = Array.isArray(parsed.Testaments) ? parsed.Testaments : []
    testaments.forEach((testament: any) => {
        const testamentBooks = Array.isArray(testament?.Books) ? testament.Books : []
        testamentBooks.forEach((book: any) => {
            books.push({
                number: Number(book?.ID ?? 0) + 1,
                name: String(book?.Text || ""),
                abbreviation: String(book?.Abbreviation || ""),
                chapters: (Array.isArray(book?.Chapters) ? book.Chapters : []).map((chapter: any) => ({
                    number: Number(chapter?.ID ?? 1),
                    verses: (Array.isArray(chapter?.Verses) ? chapter.Verses : []).map((verse: any) => ({
                        number: Number(verse?.ID ?? 1),
                        text: String(verse?.Text || "").replace(/<\/?(?:i|b|u)>/g, "")
                    }))
                }))
            })
        })
    })

    if (!books.length) return null

    return {
        id,
        name: String(parsed.Text || id),
        metadata: {
            title: String(parsed.Text || id),
            abbreviation: String(parsed.Abbreviation || ""),
            language
        },
        copyright: String(parsed.Copyright || parsed.Publisher || ""),
        books
    }
}

export function bibleLanguageFromName(name: string): string {
    const value = (name || "").toLowerCase()
    if (value.includes("haitian") || value.includes("creole") || value.includes("kreyol") || value.includes("kreyòl")) return "ht"
    if (value.includes("french") || value.includes("segond") || value.includes("louis")) return "fr"
    if (value.includes("king james") || value.includes("english") || value.includes("kjv")) return "en"
    return ""
}

export function stableBibleId(name: string, language: string): string {
    if (language === "fr" || /segond|lsg/i.test(name)) return "eeds-lsg"
    if (language === "ht" || /haitian|creole|krey/i.test(name)) return "eeds-hc"
    if (language === "en" && /king james|kjv/i.test(name) && !/new king|modern/i.test(name)) return "eeds-kjv"
    return ""
}
