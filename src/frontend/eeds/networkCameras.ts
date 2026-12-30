export type NetworkCameraFit = "cover" | "contain"

export type NetworkCamera = {
    id: string
    name: string
    url: string
    fallbackUrl: string
    rtspUrl: string
    username: string
    password: string
    fit: NetworkCameraFit
    enabled: boolean
}

export type StreamKind = "whep" | "hls" | "http" | "rtsp" | "unknown"

export const EEDS_MEDIAMTX_HOST = "192.168.1.148"
export const NETWORK_CAMERA_RETRY_MS = 4000
export const NETWORK_CAMERA_CONNECT_TIMEOUT_MS = 8000

export const DEFAULT_NETWORK_CAMERAS: NetworkCamera[] = [
    {
        id: "eeds-ptz1",
        name: "PTZ 1 — Stage",
        url: `http://${EEDS_MEDIAMTX_HOST}:8889/ptz1/whep`,
        fallbackUrl: `http://${EEDS_MEDIAMTX_HOST}:8888/ptz1/index.m3u8`,
        rtspUrl: "rtsp://192.168.1.152:554/live/av1",
        username: "",
        password: "",
        fit: "cover",
        enabled: true
    },
    {
        id: "eeds-ptz2",
        name: "PTZ 2 — Band",
        url: `http://${EEDS_MEDIAMTX_HOST}:8889/ptz2/whep`,
        fallbackUrl: `http://${EEDS_MEDIAMTX_HOST}:8888/ptz2/index.m3u8`,
        rtspUrl: "rtsp://192.168.1.123:554/live/av1",
        username: "",
        password: "",
        fit: "cover",
        enabled: true
    },
    {
        id: "eeds-ptz3",
        name: "PTZ 3 — Congregation",
        url: `http://${EEDS_MEDIAMTX_HOST}:8889/ptz3/whep`,
        fallbackUrl: `http://${EEDS_MEDIAMTX_HOST}:8888/ptz3/index.m3u8`,
        rtspUrl: "rtsp://192.168.1.253:554/live/av0",
        username: "",
        password: "",
        fit: "cover",
        enabled: true
    }
]

export function createNetworkCameraId(): string {
    return `eeds-cam-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function emptyNetworkCamera(): NetworkCamera {
    return {
        id: createNetworkCameraId(),
        name: "Network camera",
        url: "",
        fallbackUrl: "",
        rtspUrl: "",
        username: "",
        password: "",
        fit: "cover",
        enabled: true
    }
}

export function classifyStreamUrl(url: string): StreamKind {
    const value = String(url || "")
        .trim()
        .toLowerCase()
    if (!value) return "unknown"
    if (value.startsWith("rtsp://") || value.startsWith("rtsps://")) return "rtsp"
    if (value.includes("/whep") || value.includes("whep?")) return "whep"
    if (value.includes(".m3u8") || value.includes("/hls")) return "hls"
    if (value.startsWith("http://") || value.startsWith("https://")) return "http"
    return "unknown"
}

export function deriveHlsFallbackUrl(url: string): string {
    const raw = String(url || "").trim()
    if (!raw) return ""
    try {
        const parsed = new URL(raw)
        const whepMatch = parsed.pathname.match(/^(.*)\/whep\/?$/i)
        if (!whepMatch) return classifyStreamUrl(raw) === "hls" ? raw : ""
        const pathName = whepMatch[1].replace(/\/+$/, "") || ""
        const hlsPort = parsed.port === "8889" || !parsed.port ? "8888" : parsed.port
        return `${parsed.protocol}//${parsed.hostname}:${hlsPort}${pathName}/index.m3u8`
    } catch {
        return ""
    }
}

export function applyUrlCredentials(url: string, username: string, password: string): string {
    const raw = String(url || "").trim()
    if (!raw || !username) return raw
    try {
        const parsed = new URL(raw)
        if (parsed.username) return raw
        parsed.username = username
        parsed.password = password || ""
        return parsed.toString()
    } catch {
        return raw
    }
}

export function basicAuthHeader(username: string, password: string): string {
    if (!username) return ""
    const token = typeof btoa === "function" ? btoa(`${username}:${password || ""}`) : Buffer.from(`${username}:${password || ""}`).toString("base64")
    return `Basic ${token}`
}

export function normalizeNetworkCamera(input: Partial<NetworkCamera> | null | undefined, fallbackId = ""): NetworkCamera | null {
    if (!input || typeof input !== "object") return null
    const id = String(input.id || fallbackId || "").trim()
    const name = String(input.name || "").trim()
    if (!id || !name) return null
    const url = String(input.url || "").trim()
    const fallbackUrl = String(input.fallbackUrl || "").trim() || deriveHlsFallbackUrl(url)
    return {
        id,
        name,
        url,
        fallbackUrl,
        rtspUrl: String(input.rtspUrl || "").trim(),
        username: String(input.username || ""),
        password: String(input.password || ""),
        fit: input.fit === "contain" ? "contain" : "cover",
        enabled: input.enabled !== false
    }
}

export function readNetworkCameras(stored: any): NetworkCamera[] {
    if (!Array.isArray(stored?.eedsNetworkCameras)) return DEFAULT_NETWORK_CAMERAS.map((camera) => ({ ...camera }))
    return stored.eedsNetworkCameras.map((camera: Partial<NetworkCamera>, index: number) => normalizeNetworkCamera(camera, `eeds-cam-${index + 1}`)).filter(Boolean) as NetworkCamera[]
}

export function enabledNetworkCameras(cameras: NetworkCamera[]): NetworkCamera[] {
    return cameras.filter((camera) => camera.enabled && (camera.url || camera.fallbackUrl))
}

export function findNetworkCamera(cameras: NetworkCamera[], id: string): NetworkCamera | undefined {
    return cameras.find((camera) => camera.id === id)
}

export function playableCameraUrls(camera: NetworkCamera): { primary: string; fallback: string; kind: StreamKind } {
    const primary = applyUrlCredentials(camera.url, camera.username, camera.password)
    const fallback = applyUrlCredentials(camera.fallbackUrl || deriveHlsFallbackUrl(camera.url), camera.username, camera.password)
    return { primary, fallback, kind: classifyStreamUrl(camera.url || camera.fallbackUrl) }
}

export function looksLikeNdiHx(name: string): boolean {
    return /ndi[\s_-]*hx|\bhx\b/i.test(String(name || ""))
}

export function ndiReceiveHint(name: string, ndiAvailable: boolean): string {
    if (!ndiAvailable) return "ndiRuntimeMissing"
    if (looksLikeNdiHx(name)) return "ndiHxWaiting"
    return "ndiWaiting"
}

export function defaultsContainSecrets(cameras: NetworkCamera[] = DEFAULT_NETWORK_CAMERAS): boolean {
    return cameras.some((camera) => !!camera.username || !!camera.password || /:\/\/[^/]+:[^/]+@/.test(camera.url) || /:\/\/[^/]+:[^/]+@/.test(camera.rtspUrl))
}
