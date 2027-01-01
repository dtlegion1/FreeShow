<script lang="ts">
    import { language, scriptures, scriptureSettings } from "../../stores"
    import { eedsText } from "../../eeds/i18n"
    import { applyMultilingualSelection, saveMultilingualSettings } from "../../eeds/multilingualApply"
    import { moveVersion, MULTILINGUAL_PRESETS, normalizeMultilingualSettings, uniqueVersionIds } from "../../eeds/multilingual"
    import { keysToID } from "../helpers/array"

    export let compact = false

    $: t = (key: string) => eedsText(key, $language)
    $: settings = normalizeMultilingualSettings($scriptureSettings.multilingual)
    $: bibleList = keysToID($scriptures).filter((bible) => !bible.collection)
    $: selected = settings.versions
    $: availableToAdd = bibleList.filter((bible) => !selected.some((version) => version.id === bible.id))

    let styleOpen: { [id: string]: boolean } = {}

    function bibleName(id: string) {
        const bible = $scriptures[id]
        return bible?.customName || bible?.name || id
    }

    function applyIds(ids: string[]) {
        applyMultilingualSelection(uniqueVersionIds(ids))
    }

    function addBible(id: string) {
        if (!id || selected.length >= 3) return
        applyIds([...selected.map((version) => version.id), id])
    }

    function removeBible(id: string) {
        const next = selected.map((version) => version.id).filter((value) => value !== id)
        if (!next.length) return
        applyIds(next)
    }

    function reorder(index: number, direction: -1 | 1) {
        applyIds(
            moveVersion(
                selected.map((version) => version.id),
                index,
                direction
            )
        )
    }

    function applyPreset(ids: string[]) {
        const available = ids.filter((id) => $scriptures[id])
        if (!available.length) return
        applyIds(available)
    }

    function updateStyle(id: string, patch: Record<string, any>) {
        const versions = selected.map((version) => (version.id === id ? { ...version, ...patch } : version))
        saveMultilingualSettings({ versions })
        applyMultilingualSelection(
            versions.map((version) => version.id),
            versions
        )
    }

    function updateSetting(patch: Record<string, any>) {
        saveMultilingualSettings(patch)
        applyMultilingualSelection(selected.map((version) => version.id))
    }
</script>

<div class="languages" class:compact data-testid="eeds-languages">
    <div class="head">
        <strong>{t("languages")}</strong>
        <label class="toggle">
            <input
                type="checkbox"
                checked={settings.enabled}
                on:change={(e) => {
                    saveMultilingualSettings({ enabled: e.currentTarget.checked })
                    if (e.currentTarget.checked) applyIds(selected.map((version) => version.id))
                }}
            />
            {t("languagesOn")}
        </label>
    </div>

    <div class="presets">
        {#each MULTILINGUAL_PRESETS as preset}
            <button type="button" class="preset" on:click={() => applyPreset(preset.ids)}>{t("preset_" + preset.id)}</button>
        {/each}
    </div>

    {#each selected as version, index}
        <div class="row">
            <span class="order">{index + 1}</span>
            <span class="name">{bibleName(version.id)}</span>
            <button type="button" class="mini" disabled={index === 0} on:click={() => reorder(index, -1)} title={t("moveUp")}>↑</button>
            <button type="button" class="mini" disabled={index === selected.length - 1} on:click={() => reorder(index, 1)} title={t("moveDown")}>↓</button>
            <button type="button" class="mini" on:click={() => (styleOpen = { ...styleOpen, [version.id]: !styleOpen[version.id] })} title={t("languageStyle")}>Aa</button>
            <button type="button" class="mini" disabled={selected.length === 1} on:click={() => removeBible(version.id)} title={t("removeLanguage")}>×</button>
        </div>
        {#if styleOpen[version.id]}
            <div class="style">
                <label>{t("font")} <input value={version.fontFamily} on:change={(e) => updateStyle(version.id, { fontFamily: e.currentTarget.value })} /></label>
                <label>{t("size")} <input type="number" min="24" max="140" value={version.fontSize} on:change={(e) => updateStyle(version.id, { fontSize: Number(e.currentTarget.value) })} /></label>
                <label>{t("color")} <input type="color" value={version.color} on:change={(e) => updateStyle(version.id, { color: e.currentTarget.value })} /></label>
                <label><input type="checkbox" checked={version.bold} on:change={(e) => updateStyle(version.id, { bold: e.currentTarget.checked })} /> {t("bold")}</label>
                <label><input type="checkbox" checked={version.italic} on:change={(e) => updateStyle(version.id, { italic: e.currentTarget.checked })} /> {t("italic")}</label>
            </div>
        {/if}
    {/each}

    {#if selected.length < 3 && availableToAdd.length}
        <select
            on:change={(e) => {
                addBible(e.currentTarget.value)
                e.currentTarget.value = ""
            }}
        >
            <option value="">{t("addLanguage")}</option>
            {#each availableToAdd as bible}
                <option value={bible.id}>{bible.customName || bible.name}</option>
            {/each}
        </select>
    {/if}

    <div class="options">
        <label>
            {t("versesPerSlide")}
            <select value={settings.versesPerSlide} on:change={(e) => updateSetting({ versesPerSlide: Number(e.currentTarget.value) })}>
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
            </select>
        </label>
        <label class="toggle">
            <input type="checkbox" checked={settings.showVersionNames} on:change={(e) => updateSetting({ showVersionNames: e.currentTarget.checked })} />
            {t("showVersionNames")}
        </label>
    </div>

    {#if settings.missingNotice}
        <div class="notice">{t("missingBibleNotice")}</div>
    {/if}
    {#if $scriptureSettings.multilingualMissing}
        <div class="notice">{$scriptureSettings.multilingualMissing}</div>
    {/if}
</div>

<style>
    .languages {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 8px;
        background: #24262a;
        border-bottom: 1px solid #3a3d44;
        color: #eee;
        font-size: 0.85em;
    }
    .head,
    .row,
    .options,
    .presets,
    .style {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
    }
    .head {
        justify-content: space-between;
    }
    .preset,
    .mini,
    select,
    input[type="number"],
    .style input {
        background: #1c1d21;
        color: #eee;
        border: 1px solid #3a3d44;
        border-radius: 4px;
        padding: 2px 6px;
    }
    .preset {
        cursor: pointer;
        font-size: 0.8em;
    }
    .name {
        flex: 1;
        min-width: 80px;
    }
    .order {
        opacity: 0.6;
        width: 1em;
    }
    .notice {
        opacity: 0.8;
        font-size: 0.85em;
    }
    .compact {
        font-size: 0.8em;
    }
</style>
