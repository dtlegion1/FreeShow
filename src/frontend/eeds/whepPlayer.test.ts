import { describe, expect, it } from "vitest"
import { WHEP_ICE_GATHER_MS } from "./networkCameras"
import { buildTrickleSdpFragment, lanRtcConfiguration, waitForLanIceGathering } from "./whepPlayer"

const offerSdp = ["v=0", "a=ice-ufrag:abcd", "a=ice-pwd:secretpwd", "m=video 9 UDP/TLS/RTP/SAVPF 96", "a=mid:0", "m=audio 9 UDP/TLS/RTP/SAVPF 111", "a=mid:1", ""].join("\r\n")

describe("EEDS WHEP LAN playback", () => {
    it("uses no STUN servers so LAN ICE does not wait on the internet", () => {
        expect(lanRtcConfiguration()).toEqual({ iceServers: [], iceCandidatePoolSize: 0, bundlePolicy: "max-bundle" })
        expect(WHEP_ICE_GATHER_MS).toBeLessThanOrEqual(300)
    })

    it("builds a MediaMTX trickle ICE fragment", () => {
        const fragment = buildTrickleSdpFragment(offerSdp, { candidate: "candidate:1 1 UDP 2130706431 192.168.1.20 54321 typ host", sdpMid: "0", sdpMLineIndex: 0 })
        expect(fragment).toContain("a=ice-ufrag:abcd")
        expect(fragment).toContain("a=ice-pwd:secretpwd")
        expect(fragment).toContain("m=video 9 UDP/TLS/RTP/SAVPF 96")
        expect(fragment).toContain("a=mid:0")
        expect(fragment).toContain("a=candidate:candidate:1 1 UDP 2130706431 192.168.1.20 54321 typ host")
        expect(buildTrickleSdpFragment(offerSdp, null)).toContain("a=end-of-candidates")
    })

    it("does not wait for ICE gathering to finish before continuing", async () => {
        const listeners: Record<string, (() => void)[]> = {}
        const pc = {
            iceGatheringState: "gathering",
            addEventListener: (type: string, listener: () => void) => {
                listeners[type] = listeners[type] || []
                listeners[type].push(listener)
            },
            removeEventListener: (type: string, listener: () => void) => {
                listeners[type] = (listeners[type] || []).filter((entry) => entry !== listener)
            }
        }

        const started = Date.now()
        const pending = waitForLanIceGathering(pc, 40)
        listeners.icecandidate?.forEach((listener) => listener())
        await pending
        expect(Date.now() - started).toBeLessThan(40)
    })
})
