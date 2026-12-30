import { get } from "svelte/store"
import { OUTPUT } from "../../types/Channels"
import type { Output } from "../../types/Output"
import { enableStageOutput } from "../components/helpers/output"
import { outputs, special, stageShows } from "../stores"
import { send } from "../utils/request"
import { configureOutputForNdi, findAudienceOutputId, findStageOutputId, normalizeNdiSourceName, readEedsNdiSettings, type EedsNdiSettings } from "./ndiOutput"

export function applyEedsNdiSettings(settings: Partial<EedsNdiSettings> = {}): EedsNdiSettings {
    const current = readEedsNdiSettings(get(special), get(outputs))
    const next: EedsNdiSettings = {
        enabled: settings.enabled ?? current.enabled,
        sourceName: normalizeNdiSourceName(settings.sourceName ?? current.sourceName),
        stageEnabled: settings.stageEnabled ?? current.stageEnabled
    }

    special.update((value) => ({
        ...value,
        eedsNdiEnabled: next.enabled,
        eedsNdiName: next.sourceName,
        eedsNdiStage: next.stageEnabled
    }))

    let currentOutputs = get(outputs)
    let audienceId = findAudienceOutputId(currentOutputs)
    if (!audienceId) return next

    if (next.stageEnabled && !findStageOutputId(currentOutputs)) {
        const layouts = get(stageShows)
        const stageLayoutId = layouts.default ? "default" : Object.keys(layouts)[0] || ""
        if (stageLayoutId) enableStageOutput({ stageOutput: stageLayoutId, name: "Stage" })
        currentOutputs = get(outputs)
        audienceId = findAudienceOutputId(currentOutputs)
    }

    const stageId = findStageOutputId(currentOutputs)
    const recreate: { id: string; output: Output }[] = []

    outputs.update((all) => {
        if (audienceId && all[audienceId]) {
            all[audienceId] = configureOutputForNdi(all[audienceId], { enabled: next.enabled, sourceName: next.sourceName, stage: false })
            recreate.push({ id: audienceId, output: all[audienceId] })
        }
        if (stageId && all[stageId]) {
            all[stageId] = configureOutputForNdi(all[stageId], { enabled: next.enabled && next.stageEnabled, sourceName: next.sourceName, stage: true })
            recreate.push({ id: stageId, output: all[stageId] })
        }
        return all
    })

    recreate.forEach(({ id, output }) => {
        if (output.enabled) send(OUTPUT, ["CREATE"], { ...output, id })
    })

    return next
}
