<script lang="ts">
    import { drawerTabsData, language, outLocked } from "../../stores"
    import { eedsText } from "../../eeds/i18n"
    import { blackout, clearEverything, clearMedia, clearText, showLogo } from "../../eeds/actions"
    import Audio from "../drawer/audio/Audio.svelte"
    import Overlays from "../drawer/pages/Overlays.svelte"
    import Actions from "../drawer/pages/Actions.svelte"
    import Timers from "../drawer/timers/Timers.svelte"
    import Preview from "../output/preview/Preview.svelte"
    import ShowTools from "../show/ShowTools.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import FollowPanel from "./FollowPanel.svelte"
    import LiveListenPanel from "./LiveListenPanel.svelte"
    import NextSlidePreview from "./NextSlidePreview.svelte"
    import { OutputHelper } from "../helpers/OutputHelper"
    import { advanceMultilingualLiveSlide } from "../drawer/bible/scripture"
    import { outputIsScripture } from "../drawer/bible/scripture"
    import { triggerFunction } from "../../utils/common"

    function go(next: boolean) {
        if (outputIsScripture() && advanceMultilingualLiveSlide(next)) return
        if (outputIsScripture()) {
            triggerFunction(next ? "scripture_next" : "scripture_previous")
            return
        }
        OutputHelper.advanceOutputs(next ? "next" : "previous")
    }

    let tab: "timers" | "audio" | "props" | "macros" | "listen" | "follow" = "timers"
    $: audioTab = $drawerTabsData.audio?.activeSubTab || null
    $: overlayTab = $drawerTabsData.overlays?.activeSubTab || null
    $: t = (key: string) => eedsText(key, $language)
</script>

<div class="hybrid-right" data-testid="eeds-preview">
    <div class="preview">
        <Preview hideOperatorControls />
    </div>

    <NextSlidePreview />

    <div class="live-controls" data-testid="eeds-live-controls">
        <MaterialButton disabled={$outLocked} title={t("previous")} on:click={() => go(false)}>{t("previous")}</MaterialButton>
        <MaterialButton disabled={$outLocked} title={t("next")} on:click={() => go(true)}>{t("next")}</MaterialButton>
        <MaterialButton disabled={$outLocked} title={t("clearText")} on:click={clearText} red>{t("clearTextShort")}</MaterialButton>
        <MaterialButton disabled={$outLocked} title={t("clearMedia")} on:click={clearMedia} red>{t("clearMediaShort")}</MaterialButton>
        <MaterialButton disabled={$outLocked} title={t("logo")} on:click={showLogo}>{t("logo")}</MaterialButton>
        <MaterialButton disabled={$outLocked} title={t("black")} on:click={blackout} red>{t("black")}</MaterialButton>
        <MaterialButton disabled={$outLocked} title={t("clearAll")} on:click={clearEverything} red>{t("clearAllShort")}</MaterialButton>
    </div>

    <div class="tools">
        <ShowTools />
    </div>

    <div class="tabs">
        <MaterialButton isActive={tab === "timers"} on:click={() => (tab = "timers")}>{t("timers")}</MaterialButton>
        <MaterialButton isActive={tab === "audio"} on:click={() => (tab = "audio")}>{t("audio")}</MaterialButton>
        <MaterialButton isActive={tab === "props"} on:click={() => (tab = "props")}>{t("props")}</MaterialButton>
        <MaterialButton isActive={tab === "macros"} on:click={() => (tab = "macros")}>{t("macros")}</MaterialButton>
        <MaterialButton isActive={tab === "listen"} on:click={() => (tab = "listen")}>{t("liveListen")}</MaterialButton>
        <MaterialButton isActive={tab === "follow"} on:click={() => (tab = "follow")}>{t("followTab")}</MaterialButton>
    </div>

    <div class="utility">
        {#if tab === "follow"}
            <FollowPanel />
        {:else if tab === "listen"}
            <LiveListenPanel />
        {:else if tab === "audio"}
            <Audio active={audioTab} searchValue="" />
        {:else if tab === "timers"}
            <Timers searchValue="" />
        {:else if tab === "props"}
            <Overlays active={overlayTab} searchValue="" />
        {:else}
            <Actions searchValue="" />
        {/if}
    </div>
</div>

<style>
    .hybrid-right {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-width: 320px;
        background: #16171a;
        color: #eee;
    }
    .preview {
        min-height: 200px;
        background: #000;
        display: flex;
        flex-direction: column;
    }
    .live-controls {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        padding: 6px;
        background: #1d1e22;
        border-top: 1px solid #2c2c30;
    }
    .live-controls :global(button) {
        flex: 1 1 30%;
        font-size: 0.75em;
        padding: 6px 4px !important;
    }
    .tools {
        border-top: 1px solid #2c2c30;
        max-height: 140px;
        overflow: auto;
    }
    .tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 2px;
        padding: 4px;
        background: #1d1e22;
        border-top: 1px solid #2c2c30;
    }
    .utility {
        flex: 1;
        min-height: 0;
        overflow: auto;
    }
</style>
