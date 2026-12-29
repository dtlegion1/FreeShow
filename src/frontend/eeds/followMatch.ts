import { expandBibleReference, lookupBookNames, parseBibleQuery } from "./bibleLookup"

export type FollowScope = "agenda" | "library" | "bible"

export type FollowSlide = {
    showId: string
    showName: string
    index: number
    text: string
    scope: FollowScope
}

export type FollowMatch = {
    showId: string
    showName: string
    index: number
    text: string
    scope: FollowScope
    confidence: number
    reference?: string
}

export const FOLLOW_SUGGEST_THRESHOLD = 0.55
export const FOLLOW_AUTO_THRESHOLD = 0.82

export function normalizeFollowText(value: string): string {
    return (value || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim()
}

export function followTokens(value: string): string[] {
    return normalizeFollowText(value)
        .split(" ")
        .filter((token) => token.length > 1)
}

export function diceCoefficient(a: string[], b: string[]): number {
    if (!a.length || !b.length) return 0
    const counts = new Map<string, number>()
    a.forEach((token) => counts.set(token, (counts.get(token) || 0) + 1))
    let overlap = 0
    b.forEach((token) => {
        const left = counts.get(token) || 0
        if (left > 0) {
            overlap++
            counts.set(token, left - 1)
        }
    })
    return (2 * overlap) / (a.length + b.length)
}

export function scoreLyricMatch(transcript: string, slideText: string): number {
    const spoken = normalizeFollowText(transcript)
    const lyric = normalizeFollowText(slideText)
    if (!spoken || !lyric) return 0
    if (lyric.includes(spoken) || spoken.includes(lyric)) {
        const shorter = Math.min(spoken.length, lyric.length)
        const longer = Math.max(spoken.length, lyric.length)
        return Math.min(0.98, 0.78 + (shorter / longer) * 0.2)
    }

    const spokenTokens = followTokens(transcript)
    const lyricTokens = followTokens(slideText)
    const dice = diceCoefficient(spokenTokens, lyricTokens)
    const coverage = spokenTokens.filter((token) => lyricTokens.includes(token)).length / spokenTokens.length
    return Math.max(dice, coverage * 0.92)
}

const SPOKEN_BIBLE =
    /(?:^|\b)((?:[1-3]\s*)?[\p{L}.]+)\s*(?:chapter|chapitre|chapit|chap\.?)?\s*(\d{1,3})\s*(?::|verse|verset|vese|vèse|v\.?)?\s*(\d{1,3})\b/iu

export function parseSpokenBibleReference(transcript: string): string | null {
    const text = (transcript || "").trim()
    if (!text) return null

    const compact = text.match(/\b((?:[1-3]\s*)?[\p{L}.]+)\s*(\d{1,3})\s*[:.]\s*(\d{1,3})\b/iu)
    if (compact && lookupBookNames(compact[1])) return `${compact[1]} ${compact[2]}:${compact[3]}`

    const spoken = text.match(SPOKEN_BIBLE)
    if (spoken && lookupBookNames(spoken[1])) return `${spoken[1]} ${spoken[2]}:${spoken[3]}`

    const parsed = parseBibleQuery(text)
    if (parsed && lookupBookNames(parsed.book) && /\d/.test(parsed.rest)) return text
    return null
}

export function matchFollowTranscript(transcript: string, slides: FollowSlide[]): FollowMatch | null {
    const spokenBible = parseSpokenBibleReference(transcript)
    if (spokenBible) {
        const expanded = expandBibleReference(spokenBible)
        return {
            showId: "",
            showName: expanded[1] || spokenBible,
            index: 0,
            text: spokenBible,
            scope: "bible",
            confidence: 0.93,
            reference: spokenBible
        }
    }

    let best: FollowMatch | null = null
    for (const slide of slides) {
        let confidence = scoreLyricMatch(transcript, slide.text)
        if (!confidence && slide.showName) confidence = scoreLyricMatch(transcript, slide.showName) * 0.8
        if (slide.scope === "agenda") confidence = Math.min(0.99, confidence + 0.06)
        if (confidence < FOLLOW_SUGGEST_THRESHOLD) continue
        if (!best || confidence > best.confidence || (confidence === best.confidence && slide.scope === "agenda" && best.scope !== "agenda")) {
            best = {
                showId: slide.showId,
                showName: slide.showName,
                index: slide.index,
                text: slide.text,
                scope: slide.scope,
                confidence: Number(confidence.toFixed(3))
            }
        }
    }
    return best
}

export function shouldAutoFollow(match: FollowMatch | null, autoFollow: boolean): boolean {
    return !!match && autoFollow && match.confidence >= FOLLOW_AUTO_THRESHOLD
}

export function whisperLanguageForFollow(language: string): { code: string; note: string } {
    if (language === "fr" || language === "fr_FR") return { code: "fr", note: "French" }
    if (language === "ht") {
        return {
            code: "ht",
            note: "Haitian Creole is only weakly supported by Whisper. French is used as a fallback if Creole decoding fails."
        }
    }
    if (language === "auto") return { code: "", note: "Auto-detect English, French, or Haitian Creole" }
    return { code: "en", note: "English" }
}
