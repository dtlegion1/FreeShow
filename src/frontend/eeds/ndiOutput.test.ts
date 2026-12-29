import { describe, expect, it } from "vitest"
import { configureOutputForNdi, EEDS_DEFAULT_NDI_NAME, eedsNdiSourceName, findAudienceOutputId, findStageOutputId, normalizeNdiSourceName, readEedsNdiSettings } from "./ndiOutput"

const audience = {
    enabled: true,
    active: true,
    name: "Primary",
    color: "#fff",
    bounds: { x: 0, y: 0, width: 1920, height: 1080 },
    screen: null
}

const stage = {
    ...audience,
    name: "Stage",
    stageOutput: "default"
}

describe("EEDS NDI output helpers", () => {
    it("defaults the source name to EEDS Presenter", () => {
        expect(normalizeNdiSourceName("")).toBe(EEDS_DEFAULT_NDI_NAME)
        expect(normalizeNdiSourceName("  ")).toBe("EEDS Presenter")
        expect(eedsNdiSourceName("EEDS Presenter")).toBe("EEDS Presenter")
        expect(eedsNdiSourceName("EEDS Presenter", true)).toBe("EEDS Presenter Stage")
    })

    it("finds the audience and stage outputs", () => {
        const outputs = { main: audience, stage: stage } as any
        expect(findAudienceOutputId(outputs)).toBe("main")
        expect(findStageOutputId(outputs)).toBe("stage")
    })

    it("enables transparent NDI with the church source name", () => {
        const configured = configureOutputForNdi(audience as any, { enabled: true, sourceName: "" })
        expect(configured.ndi).toBe(true)
        expect(configured.transparent).toBe(true)
        expect(configured.ndiData?.name).toBe("EEDS Presenter")
        expect(configured.ndiData?.framerate).toBe("30")
    })

    it("turns NDI off without dropping the saved source name", () => {
        const live = configureOutputForNdi(audience as any, { enabled: true, sourceName: "EEDS Presenter" })
        const stopped = configureOutputForNdi(live, { enabled: false, sourceName: "EEDS Presenter" })
        expect(stopped.ndi).toBe(false)
        expect(stopped.ndiData?.name).toBe("EEDS Presenter")
    })

    it("reads stored Settings values", () => {
        const settings = readEedsNdiSettings({ eedsNdiEnabled: true, eedsNdiName: "EEDS Presenter", eedsNdiStage: true }, { main: { ...audience, ndi: true } } as any)
        expect(settings).toEqual({ enabled: true, sourceName: "EEDS Presenter", stageEnabled: true })
    })
})
