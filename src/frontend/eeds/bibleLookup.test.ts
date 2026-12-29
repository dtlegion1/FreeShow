import { describe, expect, it } from "vitest"
import { expandBibleReference, looksLikeBibleReference, lookupBookNames } from "./bibleLookup"

describe("EEDS Bible lookup", () => {
    it("maps English, French, and Haitian Creole abbreviations to the same book", () => {
        expect(lookupBookNames("Jn")?.en).toBe("John")
        expect(lookupBookNames("Jean")?.fr).toBe("Jean")
        expect(lookupBookNames("Jan")?.ht).toBe("Jan")
        expect(lookupBookNames("1 Jn")?.en).toBe("1 John")
    })

    it("expands a short reference into EN/FR/HT candidates", () => {
        const candidates = expandBibleReference("Jn 3:16")
        expect(candidates).toContain("Jn 3:16")
        expect(candidates).toContain("John 3:16")
        expect(candidates).toContain("Jean 3:16")
        expect(candidates).toContain("Jan 3:16")
    })

    it("detects typed Bible references", () => {
        expect(looksLikeBibleReference("Jn 3:16")).toBe(true)
        expect(looksLikeBibleReference("Amazing Grace")).toBe(false)
    })
})
