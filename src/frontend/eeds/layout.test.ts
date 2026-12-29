import { readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { EEDS_LAYOUT_ALWAYS_ON, LAYOUT_SWITCHER_ENABLED, hasLayoutSwitcher, usesEedsWorkspace, usesStockShowLayout } from "./layout"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..")

function readSrc(relativePath: string) {
    return readFileSync(resolve(root, relativePath), "utf8")
}

describe("EEDS layout is always on", () => {
    it("opens the EEDS workspace for the show page and never uses the stock show layout", () => {
        expect(EEDS_LAYOUT_ALWAYS_ON).toBe(true)
        expect(usesEedsWorkspace("show", false)).toBe(true)
        expect(usesEedsWorkspace("show", true)).toBe(false)
        expect(usesEedsWorkspace("edit", false)).toBe(false)
        expect(usesStockShowLayout("show", false, true)).toBe(false)
        expect(usesStockShowLayout("show", false, false)).toBe(false)
        expect(hasLayoutSwitcher()).toBe(false)
        expect(LAYOUT_SWITCHER_ENABLED).toBe(false)
    })

    it("does not keep a Hybrid/Stock toggle or stock layout branch in the main UI", () => {
        const mainLayout = readSrc("frontend/MainLayout.svelte")
        const toolbar = readSrc("frontend/components/eeds/HybridToolbar.svelte")
        const top = readSrc("frontend/components/main/Top.svelte")
        const settings = readSrc("frontend/components/settings/tabs/General.svelte")

        expect(mainLayout).toContain("usesEedsWorkspace")
        expect(mainLayout).toContain("HybridLayout")
        expect(mainLayout).toContain("HybridToolbar")
        expect(mainLayout).not.toContain("eedsHybridLayout")
        expect(mainLayout).not.toContain("<Top")

        expect(toolbar).toContain('go("show")')
        expect(toolbar).toContain('go("edit")')
        expect(toolbar).not.toContain(">Bible<")
        expect(toolbar).not.toContain(">Media<")
        expect(toolbar).not.toContain(">Theme<")
        expect(toolbar).not.toContain(">Reflow<")
        expect(toolbar).not.toContain(">Text<")

        const layout = readSrc("frontend/components/eeds/HybridLayout.svelte")
        const right = readSrc("frontend/components/eeds/HybridRight.svelte")
        const sidebar = readSrc("frontend/components/eeds/HybridSidebar.svelte")
        expect(layout).not.toContain("media-bin")
        expect(right).toContain("hideOperatorControls")
        expect(right).toContain("eeds-live-controls")
        expect(sidebar).toContain("eeds-song-search")
        expect(sidebar).toContain("eeds-bible-lookup")
        expect(sidebar).toContain("eeds-songbook-filter")

        for (const source of [toolbar, top, settings, mainLayout]) {
            expect(source).not.toContain("eedsHybridLayout")
            expect(source).not.toContain("Stock layout")
            expect(source).not.toContain("Toggle EEDS hybrid layout")
            expect(source).not.toContain("Switch to FreeShow layout")
        }
    })
})
