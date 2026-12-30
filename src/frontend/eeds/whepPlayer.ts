import { NETWORK_CAMERA_CONNECT_TIMEOUT_MS } from "./networkCameras"

export type WhepSession = {
    pc: RTCPeerConnection
    resourceUrl: string
    close: () => Promise<void>
}

function waitForIceGathering(pc: RTCPeerConnection, timeoutMs: number): Promise<void> {
    if (pc.iceGatheringState === "complete") return Promise.resolve()
    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            pc.removeEventListener("icegatheringstatechange", onChange)
            resolve()
        }, timeoutMs)
        function onChange() {
            if (pc.iceGatheringState !== "complete") return
            clearTimeout(timer)
            pc.removeEventListener("icegatheringstatechange", onChange)
            resolve()
        }
        pc.addEventListener("icegatheringstatechange", onChange)
    })
}

function authHeaders(authorization: string): Record<string, string> {
    const headers: Record<string, string> = { "Content-Type": "application/sdp" }
    if (authorization) headers.Authorization = authorization
    return headers
}

function withTimeout(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
    const timeout = AbortSignal.timeout(timeoutMs)
    if (!signal) return timeout
    if (typeof AbortSignal.any === "function") return AbortSignal.any([signal, timeout])
    return signal
}

export async function startWhepPlayback(video: HTMLVideoElement, url: string, options: { authorization?: string; signal?: AbortSignal } = {}): Promise<WhepSession> {
    const pc = new RTCPeerConnection({ iceServers: [] })
    const abort = options.signal
    let resourceUrl = ""

    const close = async () => {
        try {
            pc.getReceivers().forEach((receiver) => receiver.track?.stop())
            pc.close()
        } catch {
            // already closed
        }
        if (video.srcObject) video.srcObject = null
        if (resourceUrl) {
            try {
                await fetch(resourceUrl, { method: "DELETE", headers: options.authorization ? { Authorization: options.authorization } : undefined })
            } catch {
                // MediaMTX sessions also expire on their own
            }
        }
    }

    const onAbort = () => {
        void close()
    }
    abort?.addEventListener("abort", onAbort, { once: true })

    try {
        pc.addTransceiver("video", { direction: "recvonly" })
        pc.addTransceiver("audio", { direction: "recvonly" })

        const remote = new MediaStream()
        pc.ontrack = (event) => {
            event.streams[0]?.getTracks().forEach((track) => {
                if (!remote.getTracks().includes(track)) remote.addTrack(track)
            })
            if (!event.streams[0] && event.track) remote.addTrack(event.track)
            video.srcObject = remote
            video.muted = true
            void video.play().catch(() => undefined)
        }

        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        await waitForIceGathering(pc, 1500)
        if (abort?.aborted) throw new Error("aborted")

        const response = await fetch(url, {
            method: "POST",
            headers: authHeaders(options.authorization || ""),
            body: pc.localDescription?.sdp || offer.sdp || "",
            signal: withTimeout(abort, 5000)
        })
        if (!response.ok) throw new Error(`WHEP ${response.status}`)

        const answer = await response.text()
        const location = response.headers.get("Location")
        if (location) resourceUrl = new URL(location, url).toString()

        await pc.setRemoteDescription({ type: "answer", sdp: answer })

        await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error("Camera timed out")), NETWORK_CAMERA_CONNECT_TIMEOUT_MS)
            const check = () => {
                if (video.srcObject && video.readyState >= 1) {
                    clearTimeout(timer)
                    resolve()
                }
            }
            video.addEventListener("loadeddata", check, { once: true })
            pc.addEventListener("connectionstatechange", () => {
                if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
                    clearTimeout(timer)
                    reject(new Error("WebRTC connection failed"))
                }
                if (pc.connectionState === "connected") check()
            })
            check()
        })

        return { pc, resourceUrl, close }
    } catch (err) {
        await close()
        throw err
    } finally {
        abort?.removeEventListener("abort", onAbort)
    }
}
