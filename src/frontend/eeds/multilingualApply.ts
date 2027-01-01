import { get } from "svelte/store"
import { setActiveScripture } from "../converters/bible"
import { drawerTabsData, scriptures, scriptureSettings } from "../stores"
import { languageFromBibleId } from "./bibleLookup"
import { defaultVersionStyle, EEDS_MULTILINGUAL_COLLECTION_ID, isCustomScriptureCollection, multilingualTemplateId, normalizeMultilingualSettings, uniqueVersionIds, type MultilingualLanguageStyle, type MultilingualSettings } from "./multilingual"

export function getMultilingualSettings(): MultilingualSettings {
    return normalizeMultilingualSettings(get(scriptureSettings)?.multilingual)
}

export function isMultilingualActive(tabId = get(drawerTabsData).scripture?.activeSubTab || ""): boolean {
    const settings = getMultilingualSettings()
    if (!settings.enabled) return false
    if (isCustomScriptureCollection(tabId, get(scriptures))) return false
    return settings.versions.length > 0
}

export function getMultilingualVersionIds(): string[] {
    return getMultilingualSettings()
        .versions.map((version) => version.id)
        .filter((id) => !!get(scriptures)[id])
        .slice(0, 3)
}

export function bibleLanguage(id: string): "en" | "fr" | "ht" | "" {
    const scripture = get(scriptures)[id]
    return languageFromBibleId(id, scripture?.metadata?.language || "")
}

export function saveMultilingualSettings(patch: Partial<MultilingualSettings>) {
    scriptureSettings.update((settings) => {
        const current = normalizeMultilingualSettings(settings.multilingual)
        const next = normalizeMultilingualSettings({ ...current, ...patch, versions: patch.versions || current.versions })
        return { ...settings, multilingual: next }
    })
}

export function applyMultilingualSelection(versionIds?: string[], styles?: MultilingualLanguageStyle[]) {
    const settings = getMultilingualSettings()
    const ids = uniqueVersionIds(versionIds || settings.versions.map((version) => version.id)).filter((id) => !!get(scriptures)[id])
    const versions = ids.map((id) => styles?.find((style) => style.id === id) || settings.versions.find((style) => style.id === id) || defaultVersionStyle(id))

    saveMultilingualSettings({
        versions,
        versesPerSlide: versions.length > 1 ? Math.min(settings.versesPerSlide || 1, 4) : settings.versesPerSlide || 1
    })

    if (!ids.length) return

    if (ids.length === 1) {
        setActiveScripture(ids[0])
        scriptureSettings.update((current) => ({ ...current, template: "scripture", showAllVersions: false }))
        return
    }

    scriptures.update((all) => {
        all[EEDS_MULTILINGUAL_COLLECTION_ID] = {
            name: "EEDS languages",
            customName: "EEDS languages",
            collection: { versions: ids, previewIndex: 0 }
        }
        return all
    })
    setActiveScripture(EEDS_MULTILINGUAL_COLLECTION_ID)
    scriptureSettings.update((current) => ({
        ...current,
        template: multilingualTemplateId(ids.length),
        showAllVersions: true,
        verseNumbers: getMultilingualSettings().showVerseNumbers
    }))
}

export function ensureMultilingualOutput() {
    const settings = getMultilingualSettings()
    if (!settings.enabled) return
    const tabId = get(drawerTabsData).scripture?.activeSubTab || ""
    if (isCustomScriptureCollection(tabId, get(scriptures))) return
    applyMultilingualSelection()
}

export function applyDefaultMultilingualIfNeeded(availableIds: string[]) {
    const settings = getMultilingualSettings()
    if (settings.defaultsApplied) {
        applyMultilingualSelection(settings.versions.map((version) => version.id).filter((id) => availableIds.includes(id) || !!get(scriptures)[id]))
        return
    }

    const preferred = ["eeds-lsg", "eeds-hc", "eeds-kjv"].filter((id) => availableIds.includes(id) || !!get(scriptures)[id])
    const fallback = preferred.length ? preferred : availableIds.slice(0, 1)
    saveMultilingualSettings({
        defaultsApplied: true,
        enabled: true,
        versions: fallback.map(defaultVersionStyle),
        versesPerSlide: fallback.length > 1 ? 1 : 3,
        missingNotice: preferred.length < 3 ? "missing" : ""
    })
    applyMultilingualSelection(fallback)
}
