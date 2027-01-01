import type { BibleContent } from "../../types/Scripture"
import { alignedSplitForLanguages, languageTextForVerse, maxCharsForLanguages, verseHasText, versePresentInAnyLanguage } from "./multilingual"

export type MissingLanguageNote = { verse: string; missing: string[] }

export function alignMultilingualBibleContent(contents: BibleContent[], languageCount = contents.length): { contents: BibleContent[]; missing: MissingLanguageNote[] } {
    const usable = contents.filter(Boolean)
    if (!usable.length) return { contents, missing: [] }

    const missing: MissingLanguageNote[] = []
    const maxChars = maxCharsForLanguages(languageCount || usable.length)
    const aligned = usable.map((content) => ({
        ...content,
        verses: (content.verses || []).map((chapterVerses) => ({ ...chapterVerses })),
        activeVerses: (content.activeVerses || []).map((verses) => [...verses])
    }))

    const lead = aligned[0]
    lead.chapters?.forEach((chapter, chapterIndex) => {
        const selected = [...(lead.activeVerses[chapterIndex] || [])]
        const nextActive: (number | string)[] = []

        selected.forEach((verse) => {
            const base = String(verse).split("_")[0]
            const lookupVerse = String(verse).includes("_") ? base : verse

            if (!versePresentInAnyLanguage(aligned, chapter, lookupVerse) && !versePresentInAnyLanguage(aligned, chapter, verse)) return

            const texts = aligned.map((content) => languageTextForVerse(content, chapter, lookupVerse) || languageTextForVerse(content, chapter, verse))
            const missingNames = aligned.filter((_, index) => !verseHasText(texts[index])).map((content) => content.version || content.id)
            if (missingNames.length) missing.push({ verse: `${chapter}:${base}`, missing: missingNames })

            const parts = alignedSplitForLanguages(texts, maxChars)
            const partCount = Math.max(1, ...parts.map((entry) => entry.length))

            if (partCount === 1) {
                nextActive.push(verse)
                aligned.forEach((content, bibleIndex) => {
                    if (!content.verses[chapterIndex]) content.verses[chapterIndex] = {}
                    content.verses[chapterIndex][verse as any] = texts[bibleIndex] || ""
                })
                return
            }

            for (let part = 1; part <= partCount; part++) {
                const key = `${base}_${part}`
                nextActive.push(key)
                aligned.forEach((content, bibleIndex) => {
                    if (!content.verses[chapterIndex]) content.verses[chapterIndex] = {}
                    content.verses[chapterIndex][key] = parts[bibleIndex]?.[part - 1] || ""
                    delete content.verses[chapterIndex][verse as any]
                })
            }
        })

        aligned.forEach((content) => {
            if (!content.activeVerses[chapterIndex]) content.activeVerses[chapterIndex] = []
            content.activeVerses[chapterIndex] = nextActive
        })
    })

    return { contents: aligned, missing }
}

export function presentLanguageIndexes(contents: BibleContent[]): number[] {
    return contents.map((content, index) => (contentHasAnyActiveText(content) ? index : -1)).filter((index) => index >= 0)
}

function contentHasAnyActiveText(content: BibleContent): boolean {
    return (content.chapters || []).some((chapter, chapterIndex) => {
        return (content.activeVerses?.[chapterIndex] || []).some((verse) => verseHasText(languageTextForVerse(content, chapter, verse)))
    })
}
