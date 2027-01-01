<script lang="ts">
    import { createEventDispatcher, onDestroy } from "svelte"
    import { attachCameraSession, bindVideoToSession, detachCameraSession, subscribeCameraSession, type CameraSessionSnapshot } from "../../eeds/cameraSession"
    import { findNetworkCamera, readNetworkCameras } from "../../eeds/networkCameras"
    import { language, media, special } from "../../stores"
    import { eedsText } from "../../eeds/i18n"
    import { getMediaStyle } from "../helpers/media"

    $: t = (key: string) => eedsText(key, $language)

    export let id: string
    export let preview = false
    export let background = false

    let videoElem: HTMLVideoElement | undefined
    let snapshot: CameraSessionSnapshot = { id: "", key: "", status: "connecting", stream: null, lastFrame: "", usingFallback: false }
    let attachedId = ""
    let unsubscribe: (() => void) | null = null
    const dispatch = createEventDispatcher()
    let announced = false

    function announce() {
        if (announced) return
        announced = true
        dispatch("loaded", true)
    }

    $: cameras = readNetworkCameras($special)
    $: camera = findNetworkCamera(cameras, id)
    $: mediaStyle = getMediaStyle($media[id], undefined)
    $: fit = camera?.fit || mediaStyle.fit || "cover"
    $: videoStyle = `object-fit: ${fit};filter: ${mediaStyle.filter};transform: scale(${mediaStyle.flipped ? "-1" : "1"}, ${mediaStyle.flippedY ? "-1" : "1"});`
    $: status = snapshot.status === "idle" ? "connecting" : snapshot.status
    $: lastFrame = snapshot.lastFrame
    $: usingFallback = snapshot.usingFallback
    $: if (snapshot.status === "live" || snapshot.status === "offline" || snapshot.status === "rtsp") announce()
    $: if (videoElem && snapshot) bindVideoToSession(videoElem, snapshot)

    $: if (videoElem && id && id !== attachedId) {
        release()
        attachedId = id
        unsubscribe = subscribeCameraSession(id, preview, (next) => {
            snapshot = next
        })
        snapshot = attachCameraSession(id, videoElem, preview)
    }

    function release() {
        unsubscribe?.()
        unsubscribe = null
        if (attachedId) detachCameraSession(attachedId, videoElem, preview)
        attachedId = ""
    }

    onDestroy(() => {
        release()
    })
</script>

<div class="network-camera" class:preview class:background data-camera={id} data-status={status}>
    {#if lastFrame && status !== "live"}
        <img class="poster" src={lastFrame} alt="" style={videoStyle} />
    {/if}
    <video bind:this={videoElem} autoplay playsinline muted style={videoStyle}></video>
    {#if status !== "live"}
        <div class="status">
            {#if status === "connecting"}
                {t("cameraConnecting")}
            {:else if status === "rtsp"}
                {t("cameraRtsp")}
            {:else}
                {t("cameraOffline")}
            {/if}
        </div>
    {:else if usingFallback && preview}
        <div class="badge">HLS</div>
    {/if}
</div>

<style>
    .network-camera {
        position: relative;
        width: 100%;
        height: 100%;
        background: #000;
        overflow: hidden;
    }
    video,
    .poster {
        width: 100%;
        height: 100%;
        object-fit: cover;
        background: #000;
    }
    .poster {
        position: absolute;
        inset: 0;
    }
    .preview video,
    .preview .poster {
        aspect-ratio: 16 / 9;
    }
    .status {
        position: absolute;
        inset-inline: 0;
        bottom: 0;
        padding: 6px 8px;
        text-align: center;
        color: #ffd0d0;
        background: rgb(0 0 0 / 0.55);
        font-size: 0.85em;
    }
    .badge {
        position: absolute;
        top: 4px;
        inset-inline-end: 4px;
        padding: 1px 6px;
        border-radius: 8px;
        background: rgb(0 0 0 / 0.65);
        color: #fff;
        font-size: 0.7em;
    }
</style>
