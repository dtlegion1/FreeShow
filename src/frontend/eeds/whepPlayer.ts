import { NETWORK_CAMERA_CONNECT_TIMEOUT_MS, WHEP_HTTP_TIMEOUT_MS, WHEP_ICE_GATHER_MS } from "./networkCameras"

export type WhepSession = {
    pc: RTCPeerConnection
    resourceUrl: string
    stream: MediaStream
    close: () => Promise<void>
}

export type IceGatheringLike = {
    iceGatheringState: string
    addEventListener: (type: string, listener: (event?: unknown) => void) => void
    removeEventListener: (type: string, listener: (event?: unknown) => void) => void
}

export function lanRtcConfiguration(): RTCConfiguration {
    return { iceServers: [], iceCandidatePoolSize: 0, bundlePolicy: "max-bundle" }
}

export function waitForLanIceGathering(pc: IceGatheringLike, timeoutMs = WHEP_ICE_GATHER_MS): Promise<void> {
    if (pc.iceGatheringState === "complete") return Promise.resolve()
    return new Promise((resolve) => {
        let settled = false
        const finish = () => {
            if (settled) return
            settled = true
            clearTimeout(timer)
            pc.removeEventListener("icegatheringstatechange", onGathering)
            pc.removeEventListener("icecandidate", onCandidate)
            resolve()
        }
        const timer = setTimeout(finish, timeoutMs)
        function onGathering() {
            if (pc.iceGatheringState === "complete") finish()
        }
        function onCandidate() {
            finish()
        }
        pc.addEventListener("icegatheringstatechange", onGathering)
        pc.addEventListener("icecandidate", onCandidate)
    })
}

export function mediaLineForCandidate(sdp: string, candidate: { sdpMid?: string | null; sdpMLineIndex?: number | null }): string {
    const lines = String(sdp || "").split(/\r?\n/)
    const mid = candidate.sdpMid
    if (mid) {
        let current = ""
        for (const line of lines) {
            if (line.startsWith("m=")) current = line.slice(2)
            if (line === `a=mid:${mid}` && current) return current
        }
    }
    const media = lines.filter((line) => line.startsWith("m=")).map((line) => line.slice(2))
    const index = candidate.sdpMLineIndex ?? 0
    return media[index] || media[0] || "video 9 UDP/TLS/RTP/SAVPF 96"
}

export function buildTrickleSdpFragment(sdp: string, candidate: { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null } | null): string {
    const ufrag = String(sdp || "").match(/a=ice-ufrag:([^\r\n]+)/)?.[1] || ""
    const pwd = String(sdp || "").match(/a=ice-pwd:([^\r\n]+)/)?.[1] || ""
    if (!candidate?.candidate) {
        return [`a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, "a=end-of-candidates", ""].join("\r\n")
    }
    const mid = candidate.sdpMid ?? String(candidate.sdpMLineIndex ?? 0)
    const media = mediaLineForCandidate(sdp, candidate)
    return [`a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, `m=${media}`, `a=mid:${mid}`, `a=candidate:${candidate.candidate}`, ""].join("\r\n")
}

function authHeaders(authorization: string, contentType: string): Record<string, string> {
    const headers: Record<string, string> = { "Content-Type": contentType }
    if (authorization) headers.Authorization = authorization
    return headers
}

function withTimeout(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
    const timeout = AbortSignal.timeout(timeoutMs)
    if (!signal) return timeout
    const controller = new AbortController()
    const abort = () => controller.abort()
    if (signal.aborted || timeout.aborted) controller.abort()
    else {
        signal.addEventListener("abort", abort, { once: true })
        timeout.addEventListener("abort", abort, { once: true })
    }
    return controller.signal
}

async function patchTrickleCandidate(resourceUrl: string, fragment: string, authorization: string, etag: string): Promise<void> {
    if (!resourceUrl || !fragment) return
    try {
        await fetch(resourceUrl, {
            method: "PATCH",
            headers: {
                ...authHeaders(authorization, "application/trickle-ice-sdpfrag"),
                "If-Match": etag || "*"
            },
            body: fragment
        })
    } catch {
        // Trickle is best-effort; the posted offer already carries LAN host candidates when they arrived in time.
    }
}

export async function startWhepPlayback(video: HTMLVideoElement | null, url: string, options: { authorization?: string; signal?: AbortSignal; onStream?: (stream: MediaStream) => void } = {}): Promise<WhepSession> {
    const pc = new RTCPeerConnection(lanRtcConfiguration())
    const abort = options.signal
    const authorization = options.authorization || ""
    let resourceUrl = ""
    let etag = "*"
    let offerPosted = false
    const pendingCandidates: RTCIceCandidate[] = []
    const remote = new MediaStream()

    const close = async () => {
        try {
            pc.getReceivers().forEach((receiver) => receiver.track?.stop())
            pc.close()
        } catch {
            // already closed
        }
        if (video?.srcObject) video.srcObject = null
        if (resourceUrl) {
            try {
                await fetch(resourceUrl, { method: "DELETE", headers: authorization ? { Authorization: authorization } : undefined })
            } catch {
                // MediaMTX sessions also expire on their own
            }
        }
    }

    const onAbort = () => {
        void close()
    }
    abort?.addEventListener("abort", onAbort, { once: true })

    const publishStream = () => {
        if (video) {
            video.srcObject = remote
            video.muted = true
            void video.play().catch(() => undefined)
        }
        options.onStream?.(remote)
    }

    try {
        pc.addTransceiver("video", { direction: "recvonly" })
        pc.addTransceiver("audio", { direction: "recvonly" })

        pc.ontrack = (event) => {
            event.streams[0]?.getTracks().forEach((track) => {
                if (!remote.getTracks().includes(track)) remote.addTrack(track)
            })
            if (!event.streams[0] && event.track) remote.addTrack(event.track)
            publishStream()
        }

        pc.onicecandidate = (event) => {
            if (!offerPosted) {
                if (event.candidate) pendingCandidates.push(event.candidate)
                return
            }
            const trickleSdp = pc.localDescription?.sdp || ""
            void patchTrickleCandidate(resourceUrl, buildTrickleSdpFragment(trickleSdp, event.candidate), authorization, etag)
        }

        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        await waitForLanIceGathering(pc, WHEP_ICE_GATHER_MS)
        if (abort?.aborted) throw new Error("aborted")

        const localSdp = pc.localDescription?.sdp || offer.sdp || ""
        const response = await fetch(url, {
            method: "POST",
            headers: authHeaders(authorization, "application/sdp"),
            body: localSdp,
            signal: withTimeout(abort, WHEP_HTTP_TIMEOUT_MS)
        })
        if (!response.ok) throw new Error(`WHEP ${response.status}`)

        const answer = await response.text()
        const location = response.headers.get("Location")
        if (location) resourceUrl = new URL(location, url).toString()
        etag = response.headers.get("ETag") || "*"

        await pc.setRemoteDescription({ type: "answer", sdp: answer })
        offerPosted = true
        pendingCandidates.forEach((candidate) => {
            if (candidate.candidate && !localSdp.includes(candidate.candidate)) {
                void patchTrickleCandidate(resourceUrl, buildTrickleSdpFragment(localSdp, candidate), authorization, etag)
            }
        })
        pendingCandidates.length = 0

        await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error("Camera timed out")), NETWORK_CAMERA_CONNECT_TIMEOUT_MS)
            const check = () => {
                const hasTrack = remote.getVideoTracks().some((track) => track.readyState === "live")
                const videoReady = !!video && video.readyState >= 1
                if (hasTrack || videoReady) {
                    clearTimeout(timer)
                    resolve()
                }
            }
            video?.addEventListener("loadeddata", check, { once: true })
            pc.addEventListener("connectionstatechange", () => {
                if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
                    clearTimeout(timer)
                    reject(new Error("WebRTC connection failed"))
                }
                if (pc.connectionState === "connected") check()
            })
            pc.addEventListener("track", check)
            check()
        })

        publishStream()
        return { pc, resourceUrl, stream: remote, close }
    } catch (err) {
        await close()
        throw err
    } finally {
        abort?.removeEventListener("abort", onAbort)
    }
}
