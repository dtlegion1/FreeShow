import { get } from "svelte/store"
import { stageShows } from "../stores"

export function ensureEedsStageClock() {
    const layouts = get(stageShows)
    const stageId = layouts.default ? "default" : Object.keys(layouts)[0]
    if (!stageId || !layouts[stageId]?.items) return

    const items = layouts[stageId].items
    const hasClock = Object.values(items).some((item: any) => item?.type === "clock")
    const hasNext = Object.values(items).some((item: any) => item?.type === "slide_text" && item.slideOffset === 1)
    if (hasClock && hasNext) return

    stageShows.update((all) => {
        const layout = all[stageId]
        if (!layout?.items) return all

        if (!hasNext) {
            layout.items.eedsNextLyric = {
                type: "slide_text",
                slideOffset: 1,
                lineCount: 2,
                style: "width:1870px;height:280px;left:25px;top:700px;font-family: Arial;font-weight:bold;color:#aaaaaa;",
                align: ""
            }
        }

        if (!hasClock) {
            layout.items.eedsClock = {
                type: "clock",
                style: "width:420px;height:90px;left:1475px;top:20px;font-family: Arial;font-weight:bold;font-size:64px;",
                align: ""
            }
        }

        layout.modified = Date.now()
        return all
    })
}
