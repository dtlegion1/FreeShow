<script lang="ts">
    import { onMount } from "svelte"
    import { language, outputDisplay } from "../../stores"
    import { eedsText } from "../../eeds/i18n"
    import { ensureEedsStageClock } from "../../eeds/stageLayout"
    import Show from "../show/Show.svelte"
    import Resizeable from "../system/Resizeable.svelte"
    import HybridRight from "./HybridRight.svelte"
    import HybridSidebar from "./HybridSidebar.svelte"

    $: t = (key: string) => eedsText(key, $language)

    let clock = ""
    function tick() {
        clock = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    }

    onMount(() => {
        ensureEedsStageClock()
        tick()
        const timer = setInterval(tick, 15000)
        return () => clearInterval(timer)
    })
</script>

<div class="hybrid" data-testid="eeds-workspace">
    <div class="workspace">
        <Resizeable id="leftPanel">
            <HybridSidebar />
        </Resizeable>

        <div class="center">
            <div class="slides">
                <Show />
            </div>
        </div>

        <Resizeable id="rightPanel" side="right">
            <HybridRight />
        </Resizeable>
    </div>

    <div class="status" data-testid="eeds-status">
        <span>{$outputDisplay ? t("statusLive") : t("statusReady")}</span>
        <span>{clock}</span>
        <span>Space / → {t("next")} · F2 {t("clearText")} · Esc {t("clearAll")} · ? {t("shortcuts")}</span>
    </div>
</div>

<style>
    .hybrid {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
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
    .status {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding: 4px 10px;
        font-size: 0.75em;
        background: #1b1b1d;
        border-top: 1px solid #2c2c30;
        color: #cfcfcf;
    }
</style>
