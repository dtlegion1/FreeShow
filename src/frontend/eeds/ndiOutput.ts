import type { Output, Outputs } from "../../types/Output"

export const EEDS_DEFAULT_NDI_NAME = "EEDS Presenter"

export type EedsNdiSettings = {
    enabled: boolean
    sourceName: string
    stageEnabled: boolean
}

export function normalizeNdiSourceName(name: string | undefined | null): string {
    const trimmed = String(name || "").trim()
    return trimmed || EEDS_DEFAULT_NDI_NAME
}

export function eedsNdiSourceName(baseName: string, stage = false): string {
    const name = normalizeNdiSourceName(baseName)
    return stage ? `${name} Stage` : name
}

export function findAudienceOutputId(currentOutputs: Outputs): string {
    const entries = Object.entries(currentOutputs || {})
    const enabled = entries.find(([, output]) => output && !output.stageOutput && output.enabled !== false)
    if (enabled) return enabled[0]
    const anyAudience = entries.find(([, output]) => output && !output.stageOutput)
    return anyAudience?.[0] || ""
}

export function findStageOutputId(currentOutputs: Outputs): string {
    return Object.entries(currentOutputs || {}).find(([, output]) => !!output?.stageOutput)?.[0] || ""
}

export function readEedsNdiSettings(stored: any = {}, currentOutputs: Outputs = {}): EedsNdiSettings {
    const audienceId = findAudienceOutputId(currentOutputs)
    const stageId = findStageOutputId(currentOutputs)
    const audience = audienceId ? currentOutputs[audienceId] : undefined
    const stage = stageId ? currentOutputs[stageId] : undefined
    return {
        enabled: stored?.eedsNdiEnabled === true || !!audience?.ndi,
        sourceName: normalizeNdiSourceName(stored?.eedsNdiName || audience?.ndiData?.name),
        stageEnabled: stored?.eedsNdiStage === true || !!stage?.ndi
    }
}

export function configureOutputForNdi(output: Output, options: { enabled: boolean; sourceName: string; stage?: boolean }): Output {
    const next: Output = { ...output, ndiData: { ...(output.ndiData || {}) } }
    next.ndi = !!options.enabled
    if (options.enabled) {
        next.enabled = true
        next.transparent = true
        next.ndiData = {
            ...next.ndiData,
            name: eedsNdiSourceName(options.sourceName, !!options.stage),
            framerate: next.ndiData?.framerate || "30"
        }
    }
    return next
}
