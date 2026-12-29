<script lang="ts">
    import { activePage, activePopup, language, outputDisplay, outputs, quickSearchActive } from "../../stores"
    import { eedsText, EEDS_UI_LANGUAGES } from "../../eeds/i18n"
    import { setLanguage } from "../../utils/language"
    import { toggleOutputs } from "../helpers/output"
    import Icon from "../helpers/Icon.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"

    export let isWindows = false

    $: physicalOutputWindows = Object.values($outputs).filter((a) => a.enabled && !a.invisible)
    $: t = (key: string) => eedsText(key, $language)

    function go(page: any) {
        activePage.set(page)
    }
</script>

<div class="toolbar" class:drag={!isWindows} data-testid="eeds-toolbar">
    <div class="brand">{t("brand")}</div>
    <div class="group">
        <MaterialButton title={t("show")} isActive={$activePage === "show"} on:click={() => go("show")}>
            <Icon id="slide" white />
            <span>{t("show")}</span>
        </MaterialButton>
        <MaterialButton title={t("edit")} isActive={$activePage === "edit"} on:click={() => go("edit")}>
            <Icon id="edit" white />
            <span>{t("edit")}</span>
        </MaterialButton>
        <MaterialButton title={t("stage")} isActive={$activePage === "stage"} on:click={() => go("stage")}>
            <Icon id="stage" white />
            <span>{t("stage")}</span>
        </MaterialButton>
        <MaterialButton title={t("draw")} isActive={$activePage === "draw"} on:click={() => go("draw")}>
            <Icon id="draw" white />
            <span>{t("draw")}</span>
        </MaterialButton>
        <MaterialButton title={t("search")} on:click={() => quickSearchActive.set(true)}>
            <Icon id="search" white />
            <span>{t("search")}</span>
        </MaterialButton>
        <MaterialButton title={t("shortcuts")} on:click={() => activePopup.set("shortcuts")}>
            <Icon id="info" white />
            <span>{t("shortcuts")}</span>
        </MaterialButton>
    </div>
    <div class="group right">
        <div class="langs" data-testid="eeds-language">
            {#each EEDS_UI_LANGUAGES as lang}
                <button class="lang" class:active={$language === lang.id} on:click={() => setLanguage(lang.id)}>{lang.label}</button>
            {/each}
        </div>
        <span class="pill" class:on={$outputDisplay}>{t("audience")}</span>
        <MaterialButton title={t("goLive")} red={$outputDisplay} disabled={!physicalOutputWindows.length} on:click={() => toggleOutputs(null)}>
            <Icon id="outputs" white />
            <span>{$outputDisplay ? t("live") : t("goLive")}</span>
        </MaterialButton>
        <MaterialButton title={t("settings")} isActive={$activePage === "settings"} on:click={() => go("settings")}>
            <Icon id="settings" white />
        </MaterialButton>
    </div>
</div>

<style>
    .toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        min-height: 48px;
        padding: 0 10px;
        background: #1b1b1d;
        border-bottom: 1px solid #2c2c30;
        color: #f2f2f2;
    }
    .toolbar.drag {
        -webkit-app-region: drag;
    }
    .toolbar.drag :global(button) {
        -webkit-app-region: no-drag;
    }
    .brand {
        font-weight: 700;
        letter-spacing: 0.04em;
        min-width: 140px;
    }
    .group {
        display: flex;
        align-items: center;
        gap: 2px;
        flex: 1;
        justify-content: center;
    }
    .group.right {
        justify-content: flex-end;
        flex: 0 0 auto;
        gap: 8px;
    }
    .toolbar :global(button) {
        flex-direction: column;
        min-width: 58px;
        padding: 4px 8px !important;
        border-radius: 4px;
        font-size: 0.72em;
        gap: 2px;
    }
    .langs {
        display: flex;
        gap: 2px;
    }
    .lang {
        min-width: 34px !important;
        padding: 4px 6px !important;
        background: #2a2a2e;
        color: #ddd;
        border: none;
        cursor: pointer;
        font-size: 0.75em;
        flex-direction: row !important;
    }
    .lang.active {
        background: #8b1e3f;
        color: #fff;
    }
    .pill {
        font-size: 0.75em;
        padding: 4px 8px;
        border-radius: 10px;
        background: #2a2a2e;
        opacity: 0.7;
    }
    .pill.on {
        opacity: 1;
        background: #8b1e3f;
    }
</style>
