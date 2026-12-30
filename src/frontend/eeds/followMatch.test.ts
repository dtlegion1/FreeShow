import { describe, expect, it } from "vitest"
import { FOLLOW_AUTO_THRESHOLD, matchFollowTranscript, parseSpokenBibleReference, scoreLyricMatch, shouldAutoFollow, whisperLanguageForFollow, type FollowSlide } from "./followMatch"

const slides: FollowSlide[] = [
    { showId: "agenda-grace", showName: "Amazing Grace", index: 0, text: "Amazing grace how sweet the sound", scope: "agenda" },
    { showId: "lib-grace", showName: "Amazing Grace Live", index: 0, text: "Amazing grace how sweet the sound", scope: "library" },
    { showId: "fr-louange", showName: "Louange a Dieu", index: 1, text: "Louange a Dieu Tres Haut pour son amour", scope: "agenda" },
    { showId: "ht-bondye", showName: "Gran Bondye", index: 0, text: "Gran Bondye nou adore ou", scope: "library" }
]

describe("EEDS follow matching", () => {
    it("scores a sung lyric line against the slide text", () => {
        expect(scoreLyricMatch("amazing grace how sweet the sound", "Amazing grace how sweet the sound")).toBeGreaterThan(0.9)
        expect(scoreLyricMatch("how sweet the sound", "Amazing grace how sweet the sound")).toBeGreaterThan(0.8)
    })

    it("prefers the current service agenda over the wider library", () => {
        const match = matchFollowTranscript("amazing grace how sweet the sound", slides)
        expect(match?.showId).toBe("agenda-grace")
        expect(match?.scope).toBe("agenda")
        expect(match?.confidence).toBeGreaterThan(FOLLOW_AUTO_THRESHOLD)
    })

    it("matches French and Haitian Creole lyric lines", () => {
        expect(matchFollowTranscript("louange a Dieu tres haut", slides)?.showId).toBe("fr-louange")
        expect(matchFollowTranscript("Gran Bondye nou adore ou", slides)?.showId).toBe("ht-bondye")
    })

    it("parses spoken Bible references in English, French, and Creole", () => {
        expect(parseSpokenBibleReference("John 3 verse 16")).toBe("John 3:16")
        expect(parseSpokenBibleReference("Jean 3:16")).toBe("Jean 3:16")
        expect(parseSpokenBibleReference("Jan 3 vèse 16")).toBe("Jan 3:16")
        expect(matchFollowTranscript("Jean 3:16", slides)?.scope).toBe("bible")
    })

    it("never auto-follows unless confidence is high and auto-follow is on", () => {
        const match = matchFollowTranscript("amazing grace how sweet the sound", slides)
        expect(shouldAutoFollow(match, false)).toBe(false)
        expect(shouldAutoFollow(match, true)).toBe(true)
        expect(shouldAutoFollow({ ...(match as any), confidence: 0.6 }, true)).toBe(false)
    })

    it("documents weak Haitian Creole Whisper support", () => {
        expect(whisperLanguageForFollow("ht").code).toBe("ht")
        expect(whisperLanguageForFollow("ht").note.toLowerCase()).toContain("weakly")
    })
})
