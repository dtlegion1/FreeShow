import { describe, expect, it } from "vitest"
import { firstLyricLine, isHymnNumberQuery, searchSongs } from "./songSearch"

const shows = [
    { id: "a", name: "Amazing Grace", category: "hymnal", quickAccess: { number: "42" } },
    { id: "b", name: "How Great Thou Art", category: "hymnal", quickAccess: { number: "7" } },
    { id: "c", name: "Louange a Dieu", category: "esperance", quickAccess: { number: "42" } }
] as any

const lyrics = {
    a: "Amazing grace how sweet the sound\nThat saved a wretch like me",
    b: "O Lord my God when I in awesome wonder",
    c: "Louange a Dieu Tres Haut\nPour son amour"
}

describe("EEDS song search", () => {
    it("treats hymn numbers with or without a hash as number queries", () => {
        expect(isHymnNumberQuery("42")).toBe(true)
        expect(isHymnNumberQuery("#42")).toBe(true)
        expect(isHymnNumberQuery("grace")).toBe(false)
    })

    it("finds a song by hymn number across songbooks", () => {
        const results = searchSongs(shows, "#42", lyrics)
        expect(results.map((show) => show.id)).toEqual(["a", "c"])
    })

    it("filters hymn-number results to one songbook", () => {
        const results = searchSongs(shows, "42", lyrics, "esperance")
        expect(results.map((show) => show.id)).toEqual(["c"])
    })

    it("finds a song by title or first lyric line", () => {
        expect(searchSongs(shows, "amazing", lyrics)[0].id).toBe("a")
        expect(searchSongs(shows, "how sweet", lyrics)[0].id).toBe("a")
        expect(firstLyricLine(lyrics.a)).toBe("Amazing grace how sweet the sound")
    })
})
