type HlsLike = {
    loadSource: (url: string) => void
    attachMedia: (video: HTMLVideoElement) => void
    destroy: () => void
    on: (event: string, handler: (...args: any[]) => void) => void
}

type HlsModule = {
    isSupported: () => boolean
    new (config?: Record<string, unknown>): HlsLike
    Events: { ERROR: string; MANIFEST_PARSED: string }
}

export type HlsSession = {
    close: () => void
}

const HLS_PROBE_TIMEOUT_MS = 5000
const HLS_PLAY_TIMEOUT_MS = 10000

// Chromium and Electron often answer "maybe" for HLS and then never decode it.
// Prefer hls.js whenever Media Source Extensions can play the stream.
export function shouldUseNativeHls(canPlayType: string, hlsJsSupported: boolean): boolean {
    return !hlsJsSupported && canPlayType === "probably"
}

function playbackSignal(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
    const timeout = AbortSignal.timeout(timeoutMs)
    if (!signal) return timeout
    if (typeof AbortSignal.any === "function") return AbortSignal.any([signal, timeout])
    return timeout
}

async function fetchWithDeadline(url: string, signal: AbortSignal, timeoutMs: number): Promise<Response> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
        return await Promise.race([
            fetch(url, { method: "GET", signal }),
            new Promise<Response>((_, reject) => {
                timer = setTimeout(() => reject(new Error("HLS timed out")), timeoutMs)
            })
        ])
    } finally {
        if (timer) clearTimeout(timer)
    }
}

async function loadHls(): Promise<HlsModule | null> {
    try {
        const mod: any = await import("hls.js")
        return (mod?.default || mod) as HlsModule
    } catch {
        return null
    }
}

export async function startHlsPlayback(video: HTMLVideoElement, url: string, options: { authorization?: string; signal?: AbortSignal } = {}): Promise<HlsSession> {
    const abort = options.signal
    let hls: HlsLike | null = null

    const close = () => {
        try {
            hls?.destroy()
        } catch {
            // ignore
        }
        hls = null
        video.removeAttribute("src")
        video.load()
    }

    abort?.addEventListener("abort", close, { once: true })

    const Hls = await loadHls()
    const hlsJsSupported = !!Hls?.isSupported()
    if (shouldUseNativeHls(video.canPlayType("application/vnd.apple.mpegurl"), hlsJsSupported)) {
        video.src = url
        video.muted = true
        void video.play().catch(() => undefined)
        await waitForVideo(video, abort)
        return { close }
    }

    if (!hlsJsSupported || !Hls) {
        close()
        throw new Error("HLS is not supported in this window")
    }

    // Fail fast when the playlist host is unreachable, even if fetch ignores abort.
    const probe = await fetchWithDeadline(url, playbackSignal(abort, HLS_PROBE_TIMEOUT_MS), HLS_PROBE_TIMEOUT_MS)
    if (!probe.ok) throw new Error(`HLS ${probe.status}`)

    hls = new Hls({
        lowLatencyMode: true,
        liveSyncDurationCount: 2,
        xhrSetup: (xhr: XMLHttpRequest) => {
            xhr.timeout = 5000
            if (options.authorization) xhr.setRequestHeader("Authorization", options.authorization)
        }
    })

    await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("HLS timed out")), HLS_PLAY_TIMEOUT_MS)
        hls!.on(Hls.Events.MANIFEST_PARSED, () => {
            video.muted = true
            void video.play().catch(() => undefined)
        })
        hls!.on(Hls.Events.ERROR, (_event: string, data: any) => {
            if (data?.fatal) {
                clearTimeout(timer)
                reject(new Error(data?.details || "HLS playback failed"))
            }
        })
        video.addEventListener(
            "loadeddata",
            () => {
                clearTimeout(timer)
                resolve()
            },
            { once: true }
        )
        abort?.addEventListener(
            "abort",
            () => {
                clearTimeout(timer)
                reject(new Error("aborted"))
            },
            { once: true }
        )
        hls!.loadSource(url)
        hls!.attachMedia(video)
    })

    return { close }
}

function waitForVideo(video: HTMLVideoElement, abort?: AbortSignal): Promise<void> {
    if (video.readyState >= 2) return Promise.resolve()
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("HLS timed out")), HLS_PLAY_TIMEOUT_MS)
        video.addEventListener(
            "loadeddata",
            () => {
                clearTimeout(timer)
                resolve()
            },
            { once: true }
        )
        abort?.addEventListener(
            "abort",
            () => {
                clearTimeout(timer)
                reject(new Error("aborted"))
            },
            { once: true }
        )
    })
}
