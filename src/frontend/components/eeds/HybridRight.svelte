<script lang="ts">
    import { drawerTabsData } from "../../stores"
    import Audio from "../drawer/audio/Audio.svelte"
    import Overlays from "../drawer/pages/Overlays.svelte"
    import Actions from "../drawer/pages/Actions.svelte"
    import Timers from "../drawer/timers/Timers.svelte"
    import Preview from "../output/preview/Preview.svelte"
    import ShowTools from "../show/ShowTools.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import HybridClearStrip from "./HybridClearStrip.svelte"
    import LiveListenPanel from "./LiveListenPanel.svelte"

    let tab: "listen" | "audio" | "stage" | "timers" | "props" | "macros" = "listen"
    $: audioTab = $drawerTabsData.audio?.activeSubTab || null
    $: overlayTab = $drawerTabsData.overlays?.activeSubTab || null
</script>

<div class="hybrid-right" data-testid="eeds-preview">
    <div class="preview-row">
        <div class="preview">
            <Preview />
        </div>
        <HybridClearStrip />
    </div>

    <div class="tools">
        <ShowTools />
    </div>

    <div class="tabs">
        <MaterialButton isActive={tab === "listen"} on:click={() => (tab = "listen")}>Live Listen</MaterialButton>
        <MaterialButton isActive={tab === "audio"} on:click={() => (tab = "audio")}>Audio</MaterialButton>
        <MaterialButton isActive={tab === "stage"} on:click={() => (tab = "stage")}>Messages</MaterialButton>
        <MaterialButton isActive={tab === "timers"} on:click={() => (tab = "timers")}>Timers</MaterialButton>
        <MaterialButton isActive={tab === "props"} on:click={() => (tab = "props")}>Props</MaterialButton>
        <MaterialButton isActive={tab === "macros"} on:click={() => (tab = "macros")}>Macros</MaterialButton>
    </div>

    <div class="utility">
        {#if tab === "listen"}
            <LiveListenPanel />
        {:else if tab === "audio"}
            <Audio active={audioTab} searchValue="" />
        {:else if tab === "timers"}
            <Timers searchValue="" />
        {:else if tab === "props"}
            <Overlays active={overlayTab} searchValue="" />
        {:else if tab === "macros"}
            <Actions searchValue="" />
        {:else}
            <div class="messages">Stage messages and custom text remain available from the stock Show tools and Stage page.</div>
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
    .preview-row {
        display: flex;
        min-height: 220px;
        background: #000;
    }
    .preview {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
    }
    .tools {
        border-top: 1px solid #2c2c30;
        max-height: 180px;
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
    .messages {
        padding: 12px;
        opacity: 0.75;
    }
</style>
