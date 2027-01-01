import { get } from "svelte/store"
import { special } from "../stores"
import { startHlsPlayback, type HlsSession } from "./hlsPlayer"
import { basicAuthHeader, cameraPrefersPreviewUrl, cameraReconnectDelay, cameraSessionKey, camerasToPrewarm, classifyStreamUrl, findNetworkCamera, playableCameraUrls, readCameraConnectionSettings, readNetworkCameras, type NetworkCamera } from "./networkCameras"
import { startWhepPlayback, type WhepSession } from "./whepPlayer"

export type CameraSessionStatus = "idle" | "connecting" | "live" | "offline" | "rtsp"

export type CameraSessionSnapshot = {
    id: string
    key: string
    status: CameraSessionStatus
    stream: MediaStream | null
    lastFrame: string
    usingFallback: boolean
}

type SessionListener = (snapshot: CameraSessionSnapshot) => void

type CameraSession = {
    key: string
    cameraId: string
    quality: "full" | "preview"
    status: CameraSessionStatus
    stream: MediaStream | null
    lastFrame: string
    usingFallback: boolean
    refs: number
    prewarm: boolean
    attempt: number
    connectGen: number
    abort: AbortController | null
    whep: WhepSession | null
    hls: HlsSession | null
    keeper: HTMLVideoElement | null
    retryTimer: ReturnType<typeof setTimeout> | null
    frameTimer: ReturnType<typeof setInterval> | null
    connectKey: string
    listeners: Set<SessionListener>
}

const FRAME_CAPTURE_MS = 1500
const sessions = new Map<string, CameraSession>()
const videoBindings = new WeakMap<HTMLVideoElement, string>()
let started = false
let unsubscribeSpecial: (() => void) | null = null

function snapshotOf(session: CameraSession): CameraSessionSnapshot {
    return {
        id: session.cameraId,
        key: session.key,
        status: session.status,
        stream: session.stream,
        lastFrame: session.lastFrame,
        usingFallback: session.usingFallback
    }
}

function emit(session: CameraSession) {
    const snapshot = snapshotOf(session)
    session.listeners.forEach((listener) => listener(snapshot))
}

function ensureHost(): HTMLElement | null {
    if (typeof document === "undefined") return null
    let host = document.getElementById("eeds-camera-prewarm")
    if (!host) {
        host = document.createElement("div")
        host.id = "eeds-camera-prewarm"
        host.setAttribute("aria-hidden", "true")
        host.style.cssText = "position:fixed;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none;left:-40px;top:-40px;"
        document.body.appendChild(host)
    }
    return host
}

function createKeeper(): HTMLVideoElement | null {
    const host = ensureHost()
    if (!host) return null
    const video = document.createElement("video")
    video.muted = true
    video.playsInline = true
    video.autoplay = true
    video.setAttribute("playsinline", "")
    host.appendChild(video)
    return video
}

function captureFrame(video: HTMLVideoElement | null): string {
    if (!video || video.videoWidth < 2 || video.videoHeight < 2) return ""
    try {
        const canvas = document.createElement("canvas")
        const width = Math.min(640, video.videoWidth)
        canvas.width = width
        canvas.height = Math.max(1, Math.round((width * video.videoHeight) / video.videoWidth))
        const context = canvas.getContext("2d")
        if (!context) return ""
        context.drawImage(video, 0, 0, canvas.width, canvas.height)
        return canvas.toDataURL("image/jpeg", 0.62)
    } catch {
        return ""
    }
}

function captureStreamFrom(video: HTMLVideoElement | null): MediaStream | null {
    if (!video) return null
    const capture = (video as HTMLVideoElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream }).captureStream || (video as HTMLVideoElement & { mozCaptureStream?: () => MediaStream }).mozCaptureStream
    if (!capture) return video.srcObject instanceof MediaStream ? video.srcObject : null
    try {
        return capture.call(video)
    } catch {
        return video.srcObject instanceof MediaStream ? video.srcObject : null
    }
}

function stopPlayback(session: CameraSession) {
    session.connectGen++
    if (session.retryTimer) {
        clearTimeout(session.retryTimer)
        session.retryTimer = null
    }
    if (session.frameTimer) {
        clearInterval(session.frameTimer)
        session.frameTimer = null
    }
    session.abort?.abort()
    session.abort = null
    void session.whep?.close()
    session.whep = null
    session.hls?.close()
    session.hls = null
    session.stream = null
    if (session.keeper) {
        session.keeper.srcObject = null
        session.keeper.removeAttribute("src")
    }
}

function destroySession(session: CameraSession) {
    stopPlayback(session)
    if (session.keeper) {
        session.keeper.remove()
        session.keeper = null
    }
    sessions.delete(session.key)
}

function scheduleReconnect(session: CameraSession) {
    if (session.retryTimer) clearTimeout(session.retryTimer)
    const delay = cameraReconnectDelay(session.attempt)
    session.attempt += 1
    session.retryTimer = setTimeout(() => {
        session.retryTimer = null
        if (session.refs > 0 || session.prewarm) void connectSession(session)
    }, delay)
}

function watchLiveSession(session: CameraSession) {
    if (session.frameTimer) clearInterval(session.frameTimer)
    session.frameTimer = setInterval(() => {
        const frame = captureFrame(session.keeper)
        if (frame) session.lastFrame = frame
        if (session.status !== "live") return
        const trackEnded = session.stream?.getVideoTracks().some((track) => track.readyState === "ended")
        const pcState = session.whep?.pc.connectionState
        const hlsDead = !!session.hls && !!session.keeper && session.keeper.readyState < 2 && session.keeper.networkState === HTMLMediaElement.NETWORK_NO_SOURCE
        if (trackEnded || pcState === "failed" || pcState === "disconnected" || pcState === "closed" || hlsDead) {
            session.status = "connecting"
            emit(session)
            stopPlayback(session)
            scheduleReconnect(session)
        }
    }, FRAME_CAPTURE_MS)

    const pc = session.whep?.pc
    pc?.addEventListener("connectionstatechange", () => {
        if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
            if (session.status !== "live") return
            session.status = "connecting"
            emit(session)
            stopPlayback(session)
            scheduleReconnect(session)
        }
    })
}

async function playSession(session: CameraSession, camera: NetworkCamera, signal: AbortSignal): Promise<"rtsp" | "ok"> {
    const urls = playableCameraUrls(camera, session.quality)
    if (urls.kind === "rtsp" || classifyStreamUrl(camera.url) === "rtsp") {
        session.status = "rtsp"
        emit(session)
        return "rtsp"
    }
    if (!urls.primary && !urls.fallback) throw new Error("No camera URL")
    if (!session.keeper) session.keeper = createKeeper()
    if (!session.keeper) throw new Error("Camera view is not ready")

    const authorization = basicAuthHeader(camera.username, camera.password)
    const preferHls = !!urls.primary && classifyStreamUrl(urls.primary) === "hls"

    if (!preferHls && urls.primary) {
        try {
            session.whep = await startWhepPlayback(session.keeper, urls.primary, {
                authorization,
                signal,
                onStream: (stream) => {
                    session.stream = stream
                }
            })
            session.stream = session.whep.stream
            session.usingFallback = false
            return "ok"
        } catch (err) {
            if (!urls.fallback || urls.fallback === urls.primary || signal.aborted) throw err
        }
    }

    const hlsUrl = preferHls ? urls.primary : urls.fallback
    if (!hlsUrl) throw new Error("No camera URL")
    session.hls = await startHlsPlayback(session.keeper, hlsUrl, { authorization, signal })
    session.usingFallback = true
    session.stream = captureStreamFrom(session.keeper)
    return "ok"
}

async function connectSession(session: CameraSession) {
    const cameras = readNetworkCameras(get(special))
    const camera = findNetworkCamera(cameras, session.cameraId)
    stopPlayback(session)
    if (!camera || camera.enabled === false) {
        session.status = "offline"
        emit(session)
        scheduleReconnect(session)
        return
    }

    session.status = "connecting"
    session.usingFallback = false
    emit(session)

    const gen = session.connectGen
    session.abort = new AbortController()
    try {
        const played = await playSession(session, camera, session.abort.signal)
        if (gen !== session.connectGen) return
        if (played === "rtsp") return
        session.status = "live"
        session.attempt = 0
        const frame = captureFrame(session.keeper)
        if (frame) session.lastFrame = frame
        emit(session)
        watchLiveSession(session)
    } catch {
        if (gen !== session.connectGen) return
        session.status = "offline"
        emit(session)
        scheduleReconnect(session)
    }
}

function ensureSession(cameraId: string, quality: "full" | "preview"): CameraSession {
    const key = cameraSessionKey(cameraId, quality)
    const existing = sessions.get(key)
    if (existing) return existing
    const session: CameraSession = {
        key,
        cameraId,
        quality,
        status: "idle",
        stream: null,
        lastFrame: "",
        usingFallback: false,
        refs: 0,
        prewarm: false,
        attempt: 0,
        connectGen: 0,
        abort: null,
        whep: null,
        hls: null,
        keeper: createKeeper(),
        retryTimer: null,
        frameTimer: null,
        connectKey: "",
        listeners: new Set()
    }
    sessions.set(key, session)
    return session
}

function cameraConnectKey(camera: NetworkCamera | undefined, quality: "full" | "preview"): string {
    if (!camera) return ""
    return `${camera.id}|${quality}|${camera.url}|${camera.previewUrl}|${camera.fallbackUrl}|${camera.username}|${camera.password}|${camera.enabled}`
}

function maybeStart(session: CameraSession) {
    const cameras = readNetworkCameras(get(special))
    const camera = findNetworkCamera(cameras, session.cameraId)
    const nextKey = cameraConnectKey(camera, session.quality)
    if (session.connectKey === nextKey && session.status !== "idle") {
        if (session.status === "offline" && !session.retryTimer) {
            session.connectKey = nextKey
            void connectSession(session)
        }
        return
    }
    session.connectKey = nextKey
    void connectSession(session)
}

function maybeStop(session: CameraSession) {
    if (session.refs > 0 || session.prewarm) return
    destroySession(session)
}

export function getCameraSessionSnapshot(cameraId: string, preview = false): CameraSessionSnapshot {
    const cameras = readNetworkCameras(get(special))
    const camera = findNetworkCamera(cameras, cameraId)
    const quality = cameraPrefersPreviewUrl(camera, preview) ? "preview" : "full"
    const session = sessions.get(cameraSessionKey(cameraId, quality))
    if (!session) {
        return { id: cameraId, key: cameraSessionKey(cameraId, quality), status: "idle", stream: null, lastFrame: "", usingFallback: false }
    }
    return snapshotOf(session)
}

export function subscribeCameraSession(cameraId: string, preview: boolean, listener: SessionListener): () => void {
    const cameras = readNetworkCameras(get(special))
    const camera = findNetworkCamera(cameras, cameraId)
    const quality = cameraPrefersPreviewUrl(camera, preview) ? "preview" : "full"
    const session = ensureSession(cameraId, quality)
    session.listeners.add(listener)
    listener(snapshotOf(session))
    return () => {
        session.listeners.delete(listener)
    }
}

export function attachCameraSession(cameraId: string, video: HTMLVideoElement | null | undefined, preview = false): CameraSessionSnapshot {
    startNetworkCameraSessions()
    const cameras = readNetworkCameras(get(special))
    const camera = findNetworkCamera(cameras, cameraId)
    const quality = cameraPrefersPreviewUrl(camera, preview) ? "preview" : "full"
    const session = ensureSession(cameraId, quality)
    if (video) {
        const previousKey = videoBindings.get(video)
        if (previousKey && previousKey !== session.key) {
            const previous = sessions.get(previousKey)
            videoBindings.delete(video)
            if (previous) {
                previous.refs = Math.max(0, previous.refs - 1)
                maybeStop(previous)
            }
        }
        if (videoBindings.get(video) !== session.key) {
            videoBindings.set(video, session.key)
            session.refs += 1
        }
        maybeStart(session)
        bindVideoToSession(video, session)
        return snapshotOf(session)
    }
    session.refs += 1
    maybeStart(session)
    return snapshotOf(session)
}

export function detachCameraSession(cameraId: string, video: HTMLVideoElement | null | undefined, preview = false): void {
    const cameras = readNetworkCameras(get(special))
    const camera = findNetworkCamera(cameras, cameraId)
    const quality = cameraPrefersPreviewUrl(camera, preview) ? "preview" : "full"
    const fallbackKey = cameraSessionKey(cameraId, quality)
    const key = video ? videoBindings.get(video) || fallbackKey : fallbackKey
    const session = sessions.get(key)
    if (video) {
        videoBindings.delete(video)
        video.srcObject = null
    }
    if (!session) return
    session.refs = Math.max(0, session.refs - 1)
    maybeStop(session)
}

export function bindVideoToSession(video: HTMLVideoElement, session: CameraSessionSnapshot | CameraSession): void {
    video.muted = true
    video.playsInline = true
    if (session.stream) {
        if (video.srcObject !== session.stream) video.srcObject = session.stream
        void video.play().catch(() => undefined)
        return
    }
    const live = sessions.get(session.key)
    if (live?.keeper?.srcObject && video.srcObject !== live.keeper.srcObject) {
        video.srcObject = live.keeper.srcObject
        void video.play().catch(() => undefined)
    }
}

function syncPrewarm() {
    const stored = get(special)
    const cameras = readNetworkCameras(stored)
    const settings = readCameraConnectionSettings(stored)
    const wanted = new Set(camerasToPrewarm(cameras, settings).map((camera) => camera.id))

    sessions.forEach((session) => {
        if (session.quality !== "full") return
        const shouldHold = wanted.has(session.cameraId)
        if (session.prewarm && !shouldHold) {
            session.prewarm = false
            maybeStop(session)
        }
    })

    wanted.forEach((cameraId) => {
        const session = ensureSession(cameraId, "full")
        session.prewarm = true
        maybeStart(session)
    })

    sessions.forEach((session) => {
        if (session.refs > 0 || session.prewarm) maybeStart(session)
    })
}

export function startNetworkCameraSessions(): void {
    if (typeof window === "undefined") return
    if (started) {
        syncPrewarm()
        return
    }
    started = true
    unsubscribeSpecial = special.subscribe(() => syncPrewarm())
    window.addEventListener("beforeunload", stopNetworkCameraSessions)
}

export function stopNetworkCameraSessions(): void {
    unsubscribeSpecial?.()
    unsubscribeSpecial = null
    started = false
    Array.from(sessions.values()).forEach((session) => destroySession(session))
}
