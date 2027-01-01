import { describe, expect, it } from "vitest"
import { alignedSplitForLanguages, buildMultilingualReference, groupVersesByCount, groupVersesCheckingAllLanguages, moveVersion, skipMissingLanguages, splitTextIntoAlignedParts, uniqueVersionIds, verseHasText, versePresentInAnyLanguage } from "./multilingual"
import { alignMultilingualBibleContent } from "./multilingualContent"
import { localizedBookName } from "./bibleLookup"

const john = {
    lsg: "Car Dieu a tant aimé le monde qu'il a donné son Fils unique, afin que quiconque croit en lui ne périsse point, mais qu'il ait la vie éternelle.",
    hc: "Paske, Bondye sitèlman renmen lèzòm li bay sèl Pitit li a pou yo. Tout moun ki va mete konfyans yo nan li p'ap pedi lavi yo. Okontrè y'a gen lavi ki p'ap janm fini an.",
    kjv: "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life."
}

function bible(id: string, version: string, verses: { [key: string]: string }) {
    return {
        id,
        version,
        book: "John",
        bookAbbr: "Jn",
        bookId: "43",
        chapters: [3],
        verses: [verses],
        activeVerses: [Object.keys(verses).map((key) => (Number.isNaN(Number(key)) ? key : Number(key)))],
        metadata: {},
        isApi: false,
        attributionString: "",
        attributionRequired: false
    } as any
}

describe("multilingual grouping and selection", () => {
    it("keeps at most three unique Bibles and preserves order", () => {
        expect(uniqueVersionIds(["eeds-lsg", "eeds-hc", "eeds-lsg", "eeds-kjv", "extra"])).toEqual(["eeds-lsg", "eeds-hc", "eeds-kjv"])
    })

    it("reorders languages without dropping them", () => {
        expect(moveVersion(["eeds-lsg", "eeds-hc", "eeds-kjv"], 1, -1)).toEqual(["eeds-hc", "eeds-lsg", "eeds-kjv"])
    })

    it("groups a verse range with one shared coordinate list", () => {
        const verses = [
            { chapter: 3, verse: 16 },
            { chapter: 3, verse: 17 },
            { chapter: 3, verse: 18 }
        ]
        expect(groupVersesByCount(verses, 1)).toHaveLength(3)
        expect(groupVersesByCount(verses, 2)).toEqual([
            [
                { chapter: 3, verse: 16 },
                { chapter: 3, verse: 17 }
            ],
            [{ chapter: 3, verse: 18 }]
        ])
    })

    it("moves a whole verse when any language would overflow", () => {
        const contents = [bible("eeds-lsg", "LSG", { 16: "short verse", 17: "x".repeat(180) }), bible("eeds-kjv", "KJV", { 16: "short verse", 17: "y".repeat(180) })]
        const groups = groupVersesCheckingAllLanguages(
            [
                { chapter: 3, verse: 16 },
                { chapter: 3, verse: 17 }
            ],
            contents,
            2,
            100
        )
        expect(groups).toEqual([[{ chapter: 3, verse: 16 }], [{ chapter: 3, verse: 17 }]])
    })
})

describe("missing verses", () => {
    it("treats slash placeholders and blanks as missing", () => {
        expect(verseHasText("/")).toBe(false)
        expect(verseHasText("   ")).toBe(false)
        expect(verseHasText(john.kjv)).toBe(true)
    })

    it("skips a language that does not contain the verse", () => {
        const shown = skipMissingLanguages([
            { id: "lsg", text: john.lsg },
            { id: "mkj", text: "/" },
            { id: "kjv", text: john.kjv }
        ])
        expect(shown.map((item) => item.id)).toEqual(["lsg", "kjv"])
    })

    it("keeps a verse when at least one language has it", () => {
        const contents = [bible("eeds-lsg", "LSG", { 16: john.lsg }), bible("mkj", "MKJ", { 16: "" }), bible("eeds-kjv", "KJV", { 16: john.kjv })]
        expect(versePresentInAnyLanguage(contents, 3, 16)).toBe(true)
        expect(versePresentInAnyLanguage(contents, 3, 99)).toBe(false)
    })
})

describe("aligned long-verse splitting", () => {
    it("splits every language into the same number of parts without repeating text", () => {
        const longFr = "Les secrétaires du roi furent appelés en ce temps, le vingt-troisième jour du troisième mois, qui est le mois de Sivan, et l'on écrivit, suivant tout ce qui fut ordonné par Mardochée, aux Juifs, aux satrapes, aux gouverneurs et aux chefs des provinces."
        const longEn = "Then were the king's scribes called at that time in the third month, that is, the month Sivan, on the three and twentieth day thereof; and it was written according to all that Mordecai commanded unto the Jews, and to the lieutenants, and the deputies and rulers of the provinces."
        const parts = alignedSplitForLanguages([longFr, longEn], 120)
        expect(parts[0].length).toBe(parts[1].length)
        expect(parts[0].length).toBeGreaterThan(1)
        expect(parts[0].join(" ")).toContain("secrétaires")
        expect(parts[1].join(" ")).toContain("scribes")
        expect(parts[0].join(" ")).not.toMatch(/secrétaires[\s\S]*secrétaires/)
        const rejoined = parts[0].join(" ").replace(/\s+/g, " ")
        expect(rejoined).toBe(longFr.replace(/\s+/g, " "))
    })

    it("leaves a short translation on the first part only", () => {
        const parts = splitTextIntoAlignedParts("Amen.", 3)
        expect(parts[0]).toBe("Amen.")
        expect(parts.slice(1).every((part) => part === "")).toBe(true)
    })
})

describe("references", () => {
    it("uses the main language book name and the slide range", () => {
        expect(localizedBookName(43, "fr")).toBe("Jean")
        expect(localizedBookName(43, "ht")).toBe("Jan")
        expect(buildMultilingualReference({ bookId: 43, language: "fr", chapters: [3], verses: [[16]] })).toBe("Jean 3:16")
        expect(buildMultilingualReference({ bookId: 43, language: "ht", chapters: [3], verses: [[16, 17]] })).toBe("Jan 3:16-17")
    })
})

describe("alignMultilingualBibleContent", () => {
    it("splits a long verse into matching parts for every language", () => {
        const long = "Then were the king's scribes called at that time in the third month, that is, the month Sivan, on the three and twentieth day thereof; and it was written according to all that Mordecai commanded unto the Jews, and to the lieutenants, and the deputies and rulers of the provinces which are from India unto Ethiopia."
        const contents = [bible("eeds-lsg", "LSG", { 9: long }), bible("eeds-kjv", "KJV", { 9: long + " extra words to force a split across slides for this test verse." })]
        contents.forEach((content) => {
            content.chapters = [8]
            content.activeVerses = [[9]]
        })
        const aligned = alignMultilingualBibleContent(contents, 2)
        const keys = aligned.contents[0].activeVerses[0].map(String)
        expect(keys.length).toBeGreaterThan(1)
        expect(aligned.contents[1].activeVerses[0].map(String)).toEqual(keys)
        expect(aligned.contents[0].verses[0][keys[0]]).toBeTruthy()
    })
})
