import { describe, expect, it } from "vitest"
import { convertVideoPsalmBible, looksLikeVideoPsalmBible, stableBibleId } from "./videopsalmBible"

const SAMPLE = `\uFEFF{
Text:"Bible Segond 1910",
Abbreviation:"LSG",
Copyright:"Domaine Public",
Testaments:[{
Books:[{
Text:"Jean",
Abbreviation:"Jn",
Chapters:[{
Verses:[{Text:"Au commencement"},{ID:16,Text:"Car Dieu a tant aime le monde"}]}]
}]
}]
}`

describe("VideoPsalm Bible parser", () => {
    it("detects a VideoPsalm Bible document", () => {
        expect(looksLikeVideoPsalmBible(SAMPLE)).toBe(true)
        expect(looksLikeVideoPsalmBible('{"Songs":[]}')).toBe(false)
    })

    it("maps omitted book and verse IDs to FreeShow numbering", () => {
        const bible = convertVideoPsalmBible(SAMPLE, "eeds-lsg", "fr")
        expect(bible?.books[0].number).toBe(1)
        expect(bible?.books[0].chapters[0].number).toBe(1)
        expect(bible?.books[0].chapters[0].verses[0]).toEqual({ number: 1, text: "Au commencement" })
        expect(bible?.books[0].chapters[0].verses[1].number).toBe(16)
        expect(bible?.copyright).toBe("Domaine Public")
    })

    it("assigns stable ids for the church Bibles and ignores copyrighted extras", () => {
        expect(stableBibleId("French Louis Segond (1910).json", "fr")).toBe("eeds-lsg")
        expect(stableBibleId("Haitian Creole Bible.json", "ht")).toBe("eeds-hc")
        expect(stableBibleId("English King James Version.json", "en")).toBe("eeds-kjv")
        expect(stableBibleId("English New King James Version.json", "en")).toBe("")
        expect(stableBibleId("MKJ.json", "en")).toBe("")
    })
})
