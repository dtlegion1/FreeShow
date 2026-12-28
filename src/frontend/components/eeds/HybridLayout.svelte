<script lang="ts">
    import { drawerTabsData } from "../../stores"
    import Media from "../drawer/media/Media.svelte"
    import Show from "../show/Show.svelte"
    import Resizeable from "../system/Resizeable.svelte"
    import HybridRight from "./HybridRight.svelte"
    import HybridSidebar from "./HybridSidebar.svelte"
    import HybridToolbar from "./HybridToolbar.svelte"

    $: mediaTab = $drawerTabsData.media?.activeSubTab || null
    let mediaOpen = true
</script>

<div class="hybrid">
    <HybridToolbar />
    <div class="workspace">
        <Resizeable id="leftPanel">
            <HybridSidebar />
        </Resizeable>

        <div class="center">
            <div class="slides">
                <Show />
            </div>
            <div class="media-bin" class:closed={!mediaOpen}>
                <button class="media-toggle" on:click={() => (mediaOpen = !mediaOpen)}>{mediaOpen ? "Media" : "Media ▴"}</button>
                {#if mediaOpen}
                    <div class="media-body">
                        <Media active={mediaTab} searchValue="" />
                    </div>
                {/if}
            </div>
        </div>

        <Resizeable id="rightPanel" side="right">
            <HybridRight />
        </Resizeable>
    </div>
</div>

<style>
    .hybrid {
        display: flex;
        flex-direction: column;
        height: 100%;
        background: #121316;
        color: #f3f3f3;
    }
    .workspace {
        display: flex;
        flex: 1;
        min-height: 0;
        overflow: hidden;
    }
    .center {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        background: #0f1013;
    }
    .slides {
        flex: 1;
        min-height: 0;
        overflow: auto;
    }
    .media-bin {
        height: 220px;
        border-top: 1px solid #2c2c30;
        display: flex;
        flex-direction: column;
        background: #18191d;
    }
    .media-bin.closed {
        height: 28px;
    }
    .media-toggle {
        height: 28px;
        background: #22242a;
        color: #ddd;
        border: none;
        text-align: left;
        padding: 0 10px;
        cursor: pointer;
    }
    .media-body {
        flex: 1;
        min-height: 0;
        overflow: auto;
    }
</style>
