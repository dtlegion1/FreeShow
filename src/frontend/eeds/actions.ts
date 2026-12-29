import { get } from "svelte/store"
import { setActiveScripture } from "../converters/bible"
import { playScripture, resolveScriptureReference } from "../components/drawer/bible/scripture"
import { history } from "../components/helpers/history"
import { setOutput } from "../components/helpers/output"
import { getLayoutRef } from "../components/helpers/show"
import { updateOut } from "../components/helpers/showActions"
import { loadShows } from "../components/helpers/setShow"
import { clearAll, clearBackground, clearSlide } from "../components/output/clear"
import { activeProject, activeShow, outLocked, projects, scriptureSettings, scriptures, showsCache } from "../stores"
import { expandBibleReference } from "./bibleLookup"

export const EEDS_BILINGUAL_COLLECTION_ID = "eeds-bilingual"

export function addShowToService(showId: string) {
    const projectId = get(activeProject)
    if (!projectId || !get(projects)[projectId]) return false

    const shows = get(projects)[projectId].shows || []
    const existingIndex = shows.findIndex((item) => item.id === showId)
    if (existingIndex > -1) {
        activeShow.set({ id: showId, type: "show", index: existingIndex })
        return true
    }

    const index = shows.length
    history({ id: "UPDATE", newData: { key: "shows", index, data: { id: showId } }, oldData: { id: projectId }, location: { page: "show", id: "project_ref" } })
    activeShow.set({ id: showId, type: "show", index })
    return true
}

export async function sendShowLive(showId: string) {
    if (get(outLocked) || !showId) return false

    await loadShows([showId])
    activeShow.set({ id: showId, type: "show" })

    const layoutRef = getLayoutRef(showId)
    let index = layoutRef.findIndex((slide) => !slide.data?.disabled)
    if (index < 0) index = 0
    if (!layoutRef[index]) return false

    const layoutId = get(showsCache)[showId]?.settings?.activeLayout
    updateOut(showId, index, layoutRef)
    setOutput("slide", { id: showId, layout: layoutId, index, line: 0 })
    return true
}

export function applyBilingualBible(primaryId: string, secondaryId: string) {
    if (!primaryId) return

    if (!secondaryId || secondaryId === primaryId) {
        setActiveScripture(primaryId)
        scriptureSettings.update((settings) => ({ ...settings, template: "scripture", showAllVersions: false }))
        return
    }

    scriptures.update((all) => {
        all[EEDS_BILINGUAL_COLLECTION_ID] = {
            name: "EEDS bilingual",
            customName: "EEDS bilingual",
            collection: { versions: [primaryId, secondaryId], previewIndex: 0 }
        }
        return all
    })
    setActiveScripture(EEDS_BILINGUAL_COLLECTION_ID)
    scriptureSettings.update((settings) => ({ ...settings, template: "scripture_2", showAllVersions: true }))
}

export async function sendBibleLive(query: string, scriptureId = "") {
    if (get(outLocked)) return false

    if (scriptureId) setActiveScripture(scriptureId)

    const candidates = expandBibleReference(query)
    for (const candidate of candidates) {
        const resolved = await resolveScriptureReference(candidate, scriptureId)
        if (!resolved) continue
        await playScripture()
        return true
    }
    return false
}

export function clearText() {
    if (get(outLocked)) return
    clearSlide()
}

export function clearMedia() {
    if (get(outLocked)) return
    clearBackground()
}

export function clearEverything() {
    if (get(outLocked)) return
    clearAll(true)
}

export function showLogo() {
    if (get(outLocked)) return
    clearSlide()
    clearBackground()
}

export function blackout() {
    clearEverything()
}
