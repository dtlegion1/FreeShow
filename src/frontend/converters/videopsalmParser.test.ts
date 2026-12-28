import { describe, expect, it } from "vitest"
import { extractHymnNumber, looksLikeVideoPsalm, parseSequence, parseVideoPsalmSongbook, stripBom, tagToGroup } from "./videopsalmParser"

const SAMPLE = `\uFEFF{
Guid:"book-1",
Text:"Hymnes et Louanges",
Songs:[{
Guid:"song-42",
ID:42,
Text:"#42 Louange a Dieu",
Author:"EEDS",
Sequence:"V1 C V2 C",
Verses:[
{Tag:1,ID:1,Text:"Refrain line one
Refrain line two"},
{Tag:"V1",ID:2,Text:"Verse one line"},
{Tag:"V2",ID:3,Text:"Verse two line"}]
}]
}`

describe("videopsalmParser", () => {
    it("strips a UTF-8 BOM", () => {
        expect(stripBom("\uFEFF{Text:1}")).toBe("{Text:1}")
    })

    it("detects VideoPsalm songbooks with unquoted keys", () => {
        expect(looksLikeVideoPsalm(SAMPLE)).toBe(true)
        expect(looksLikeVideoPsalm('{"name":"FreeShow"}')).toBe(false)
    })

    it("parses BOM, unquoted keys, hymn numbers, Tag:1 chorus, and Sequence", () => {
        const songbook = parseVideoPsalmSongbook(SAMPLE, "fallback")
        expect(songbook).not.toBeNull()
        expect(songbook?.name).toBe("Hymnes et Louanges")
        expect(songbook?.songs).toHaveLength(1)

        const song = songbook!.songs[0]
        expect(song.number).toBe("42")
        expect(song.title).toBe("#42 Louange a Dieu")
        expect(song.sequence).toEqual(["V1", "C", "V2", "C"])
        expect(song.verses[0].group).toBe("chorus")
        expect(song.verses[0].text).toContain("Refrain line one")
        expect(song.verses[0].text).toContain("Refrain line two")
        expect(song.verses[1].group).toBe("verse")
        expect(song.verses[2].tag).toBe("V2")
    })

    it("maps string chorus tags and hashed hymn numbers", () => {
        expect(tagToGroup("C1").group).toBe("chorus")
        expect(tagToGroup(1).group).toBe("chorus")
        expect(tagToGroup("V3").group).toBe("verse")
        expect(extractHymnNumber({ Text: "#42 Amazing Grace" }, "#42 Amazing Grace")).toBe("42")
        expect(parseSequence("V1, C; V2 | C")).toEqual(["V1", "C", "V2", "C"])
    })

    it("parses already-valid JSON songbooks", () => {
        const json = JSON.stringify({
            Text: "Chants d'Esperance",
            Songs: [
                {
                    ID: 7,
                    Text: "Song",
                    Sequence: "V1 C",
                    Verses: [
                        { Tag: "C", Text: "Chorus" },
                        { Tag: "V1", Text: "Verse" }
                    ]
                }
            ]
        })
        const songbook = parseVideoPsalmSongbook(json)
        expect(songbook?.name).toBe("Chants d'Esperance")
        expect(songbook?.songs[0].number).toBe("7")
        expect(songbook?.songs[0].verses[0].group).toBe("chorus")
    })
})
