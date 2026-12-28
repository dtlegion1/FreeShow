import { describe, expect, it } from "vitest"
import { parseAgendas, parseLiveMessage, parseLiveState } from "./liveListenParse"

describe("liveListenParse", () => {
    it("parses state with transcripts, queue, and suggest mode", () => {
        const state = parseLiveState({
            mode: "suggest",
            transcripts: { english: "The Lord is my shepherd", french: "Le Seigneur est mon berger", kreyol: "Senye a se gadò mwen" },
            queue: [{ id: "q1", reference: "Psalm 23:1", text: "The Lord is my shepherd", confidence: 0.91 }]
        })

        expect(state.mode).toBe("suggest")
        expect(state.transcripts.en).toContain("shepherd")
        expect(state.transcripts.fr).toContain("Seigneur")
        expect(state.transcripts.ht).toContain("Senye")
        expect(state.suggestions[0].id).toBe("q1")
        expect(state.suggestions[0].reference).toBe("Psalm 23:1")
    })

    it("treats auto-present aliases as auto mode", () => {
        expect(parseLiveState({ presentationMode: "auto-present" }).mode).toBe("auto")
    })

    it("parses websocket detections and agendas from Slack song lists", () => {
        const message = parseLiveMessage({ type: "verse_detected", id: "abc", reference: "Jean 3:16", text: "Car Dieu a tant aimé le monde" })
        expect(message.suggestion?.reference).toBe("Jean 3:16")

        const agendas = parseAgendas({
            agendas: [
                {
                    id: "sun",
                    name: "Sunday Service",
                    date: "2026-12-27",
                    items: ["#42 Louange a Dieu", { type: "scripture", reference: "John 3:16" }, { type: "section", title: "Sermon" }]
                }
            ]
        })

        expect(agendas).toHaveLength(1)
        expect(agendas[0].items[0].number).toBe("42")
        expect(agendas[0].items[1].type).toBe("scripture")
        expect(agendas[0].items[2].type).toBe("section")
    })
})
