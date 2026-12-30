<script lang="ts">
    import { createEventDispatcher, onDestroy } from "svelte"
    import { basicAuthHeader, classifyStreamUrl, findNetworkCamera, NETWORK_CAMERA_RETRY_MS, playableCameraUrls, readNetworkCameras } from "../../eeds/networkCameras"
    import { startHlsPlayback, type HlsSession } from "../../eeds/hlsPlayer"
    import { startWhepPlayback, type WhepSession } from "../../eeds/whepPlayer"
    import { language, media, special } from "../../stores"
    import { eedsText } from "../../eeds/i18n"
    import { getMediaStyle } from "../helpers/media"

    $: t = (key: string) => eedsText(key, $language)

    export let id: string
    export let preview = false
    export let background = false

    let videoElem: HTMLVideoElement | undefined
    let status: "connecting" | "live" | "offline" | "rtsp" = "connecting"
    let usingFallback = false
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let abort: AbortController | null = null
    let whep: WhepSession | null = null
    let hls: HlsSession | null = null
    let destroyed = false
    let currentKey = ""
    let connectGen = 0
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

    $: connectKey = camera ? `${camera.id}|${camera.url}|${camera.fallbackUrl}|${camera.username}|${camera.password}|${camera.enabled}` : id
    $: if (videoElem && connectKey && connectKey !== currentKey) {
        currentKey = connectKey
        void connect()
    }

    async function connect() {
        stopPlayback()
        if (destroyed || !videoElem) return
        if (!camera || camera.enabled === false) {
            status = "offline"
            announce()
            scheduleRetry()
            return
        }

        const urls = playableCameraUrls(camera)
        if (urls.kind === "rtsp" || classifyStreamUrl(camera.url) === "rtsp") {
            status = "rtsp"
            announce()
            return
        }
        if (!urls.primary && !urls.fallback) {
            status = "offline"
            scheduleRetry()
            return
        }

        status = "connecting"
        usingFallback = false
        abort = new AbortController()
        const gen = ++connectGen
        const authorization = basicAuthHeader(camera.username, camera.password)
        let watchdog: ReturnType<typeof setTimeout> | null = null
        const deadline = new Promise<never>((_, reject) => {
            watchdog = setTimeout(() => {
                abort?.abort()
                reject(new Error("Camera timed out"))
            }, 20000)
        })

        try {
            const playback = playCamera(urls, authorization, abort.signal)
            void playback.catch(() => undefined)
            await Promise.race([playback, deadline])
            if (destroyed || gen !== connectGen) return
            if (watchdog) clearTimeout(watchdog)
            status = "live"
            announce()
        } catch {
            if (watchdog) clearTimeout(watchdog)
            if (destroyed || gen !== connectGen) return
            status = "offline"
            announce()
            scheduleRetry()
        }
    }

    async function playCamera(urls: { primary: string; fallback: string }, authorization: string, signal: AbortSignal) {
        if (!videoElem) throw new Error("Camera view is not ready")
        try {
            if (urls.primary && classifyStreamUrl(urls.primary) !== "hls") {
                whep = await startWhepPlayback(videoElem, urls.primary, { authorization, signal })
                return
            }
            if (urls.primary) {
                hls = await startHlsPlayback(videoElem, urls.primary, { authorization, signal })
                usingFallback = true
                return
            }
            throw new Error("No WebRTC URL")
        } catch (err) {
            if (!urls.fallback || urls.fallback === urls.primary || signal.aborted) throw err
            usingFallback = true
            hls = await startHlsPlayback(videoElem, urls.fallback, { authorization, signal })
        }
    }

    function scheduleRetry() {
        if (retryTimer) clearTimeout(retryTimer)
        retryTimer = setTimeout(() => {
            retryTimer = null
            if (!destroyed) void connect()
        }, NETWORK_CAMERA_RETRY_MS)
    }

    function stopPlayback() {
        connectGen++
        if (retryTimer) {
            clearTimeout(retryTimer)
            retryTimer = null
        }
        abort?.abort()
        abort = null
        void whep?.close()
        whep = null
        hls?.close()
        hls = null
        if (videoElem) {
            videoElem.srcObject = null
        }
    }

    onDestroy(() => {
        destroyed = true
        stopPlayback()
    })
</script>

<div class="network-camera" class:preview class:background data-camera={id} data-status={status}>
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
    video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        background: #000;
    }
    .preview video {
        aspect-ratio: 16 / 9;
    }
    .status {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 8px;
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
