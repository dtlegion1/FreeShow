<script lang="ts">
    import { createEventDispatcher, onDestroy, onMount } from "svelte"
    import { NDI } from "../../../../types/Channels"
    import { language, media, outputs } from "../../../stores"
    import { eedsText } from "../../../eeds/i18n"
    import { send } from "../../../utils/request"
    import { getMediaStyle } from "../../helpers/media"
    import { findMatchingOut } from "../../helpers/output"
    import { looksLikeNdiHx } from "../../../eeds/networkCameras"
    import Card from "../Card.svelte"
    import { StreamCanvasRenderer } from "./streamCanvas"
    import { cacheStreamFrame, getCachedStreamFrame } from "./streamCache"
    import { StreamLayer } from "./streamLayer"
    import { subscribeOutputPreview } from "./outputPreview"
    import { onStreamFrame } from "../../../utils/streamPort"
    import SelectElem from "../../system/SelectElem.svelte"

    interface Screen {
        id: string
        name: string
        // set when the source is one of this machine's own outputs
        outputId?: string
    }
    export let screen: Screen
    let frame: any
    export let background = false
    export let mirror = false
    // the output showing this stream owns the receiver
    export let outputId = ""
    export let style = ""
    // only an output's own background may be composited under the page
    export let outputBackground = false

    let canvas: HTMLCanvasElement | undefined

    let stopPreview: (() => void) | null = null
    onMount(() => {
        // a tile of an own output draws its capture preview: receiving it would make its sender run for a thumbnail
        if (!background && screen.outputId) {
            stopPreview = subscribeOutputPreview(screen.outputId, 480, (f) => {
                loaded = true
                frame = f
            })
            return
        }
        // only a real output takes the full-quality receive; anything else is a thumbnail
        if (background && mirror) return
        if (background && outputId) send(NDI, ["CAPTURE_STREAM"], { source: screen, outputId })
        else send(NDI, ["RECEIVE_STREAM"], { source: screen })
    })

    const renderer = new StreamCanvasRenderer()
    // only a real output's background drives the composite (see streamLayer); a tile has no outputId
    const dispatch = createEventDispatcher()
    let announced = false
    const layer = new StreamLayer(outputBackground && background && !mirror && outputId ? outputId : "", screen.id, () => (composited = layer.composited))
    let composited = false
    // show the source's last picture until a live frame arrives
    $: if (canvas && !frame && !background) {
        const cached = getCachedStreamFrame(screen.id)
        if (cached) {
            renderer.draw(canvas, cached as never)
            loaded = true
        }
    }

    $: if (frame && canvas) {
        layer.update(canvas, frame.xres, frame.yres)
        if (layer.drawing) {
            renderer.draw(canvas, frame)
            layer.drawn()
        }
        // Background.svelte switches to a new background once it reports loaded
        if (!announced) {
            announced = true
            dispatch("loaded")
        }
    }

    const receiveStream = (data: { id: string; frame: any; time: number }) => {
        if (data.id !== screen.id) return
        loaded = true
        // a remounted tile shows this until its next refresh
        if (!background) cacheStreamFrame(screen.id, data.frame)

        frame = data.frame
    }

    const stopStream = onStreamFrame(NDI, receiveStream)
    onDestroy(() => {
        layer.destroy()
        renderer.destroy()
        stopStream()
        stopPreview?.()
        if (waitTimer) clearTimeout(waitTimer)
        if (!background && !screen.outputId) send(NDI, ["RECEIVE_STOP"], { id: screen.id })
        if (background && !mirror && outputId) send(NDI, ["CAPTURE_DESTROY"], { id: screen.id, outputId })
    })

    let loaded = false
    let waitHint = false
    let waitTimer: ReturnType<typeof setTimeout> | null = null
    $: mediaStyle = getMediaStyle($media[screen?.id], undefined)
    $: fitStyle = style || `object-fit: ${mediaStyle.fit || "cover"};`
    $: waitMessage = looksLikeNdiHx(screen.name) ? eedsText("ndiHxWaiting", $language) : eedsText("ndiWaiting", $language)
    onMount(() => {
        waitTimer = setTimeout(() => {
            if (!loaded) waitHint = true
        }, 8000)
    })
    $: if (loaded && waitTimer) {
        clearTimeout(waitTimer)
        waitTimer = null
        waitHint = false
    }
</script>

{#if background}
    <!-- hidden while the worker composites this stream -->
    <!-- data-source: part of the page's content hash (MainOutput.svelte) -->
    <div class="ndi-background">
        <canvas bind:this={canvas} data-source={screen.id} style={composited ? `${fitStyle};visibility: hidden;` : fitStyle} />
        {#if waitHint && !loaded}
            <div class="ndi-wait">{waitMessage}</div>
        {/if}
    </div>
{:else}
    <!-- class="context #screen_card" -->
    <Card outlineColor={findMatchingOut(screen.id, $outputs)} active={findMatchingOut(screen.id, $outputs) !== null} on:click title={screen.name} label={screen.name} {loaded} icon="ndi" white showPlayOnHover>
        <SelectElem style="display: flex;position: relative;" id="ndi" data={{ id: screen.id, type: "ndi", name: screen.name }} draggable>
            <canvas bind:this={canvas} />
            {#if waitHint && !loaded}
                <div class="ndi-wait tile">{waitMessage}</div>
            {/if}
        </SelectElem>
    </Card>
{/if}

<style>
    canvas {
        width: 100%;
        height: 100%;
        /* aspect-ratio: 1920/1080; */

        object-fit: cover;
    }

    .ndi-background {
        position: relative;
        width: 100%;
        height: 100%;
        background: #000;
    }

    .ndi-wait {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 12px;
        text-align: center;
        color: #ffd0d0;
        background: rgb(0 0 0 / 0.55);
        font-size: 0.9em;
    }

    .ndi-wait.tile {
        position: absolute;
        inset: auto 0 0 0;
        min-height: 0;
        padding: 4px;
        font-size: 0.75em;
    }
</style>
