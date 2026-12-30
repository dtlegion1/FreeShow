import { describe, expect, it } from "vitest"
import { shouldUseNativeHls } from "./hlsPlayer"
import { applyUrlCredentials, classifyStreamUrl, DEFAULT_NETWORK_CAMERAS, defaultsContainSecrets, deriveHlsFallbackUrl, enabledNetworkCameras, looksLikeNdiHx, ndiReceiveHint, playableCameraUrls, readNetworkCameras } from "./networkCameras"

describe("EEDS network cameras", () => {
    it("prefills the three church PTZ cameras through MediaMTX without credentials", () => {
        expect(DEFAULT_NETWORK_CAMERAS).toHaveLength(3)
        expect(DEFAULT_NETWORK_CAMERAS.map((camera) => camera.url)).toEqual(["http://192.168.1.148:8889/ptz1/whep", "http://192.168.1.148:8889/ptz2/whep", "http://192.168.1.148:8889/ptz3/whep"])
        expect(defaultsContainSecrets()).toBe(false)
        expect(DEFAULT_NETWORK_CAMERAS.every((camera) => camera.fit === "cover")).toBe(true)
    })

    it("classifies WHEP, HLS, and RTSP URLs", () => {
        expect(classifyStreamUrl("http://192.168.1.148:8889/ptz1/whep")).toBe("whep")
        expect(classifyStreamUrl("http://192.168.1.148:8888/ptz1/index.m3u8")).toBe("hls")
        expect(classifyStreamUrl("rtsp://192.168.1.152:554/live/av1")).toBe("rtsp")
    })

    it("derives an HLS fallback from a MediaMTX WHEP URL", () => {
        expect(deriveHlsFallbackUrl("http://192.168.1.148:8889/ptz1/whep")).toBe("http://192.168.1.148:8888/ptz1/index.m3u8")
    })

    it("seeds defaults when settings have never been saved", () => {
        expect(readNetworkCameras({})).toHaveLength(3)
        expect(readNetworkCameras({ eedsNetworkCameras: [] })).toEqual([])
    })

    it("keeps credentials in settings rather than source defaults", () => {
        const cameras = readNetworkCameras({
            eedsNetworkCameras: [{ id: "custom", name: "Lobby", url: "http://192.168.1.148:8889/lobby/whep", username: "operator", password: "secret", fit: "contain" }]
        })
        expect(cameras[0].username).toBe("operator")
        expect(cameras[0].fit).toBe("contain")
        expect(applyUrlCredentials(cameras[0].url, cameras[0].username, cameras[0].password)).toContain("operator")
        expect(playableCameraUrls(cameras[0]).kind).toBe("whep")
        expect(enabledNetworkCameras(cameras)).toHaveLength(1)
    })

    it("does not trust Chromium's maybe HLS support when hls.js can play the stream", () => {
        expect(shouldUseNativeHls("maybe", true)).toBe(false)
        expect(shouldUseNativeHls("probably", true)).toBe(false)
        expect(shouldUseNativeHls("probably", false)).toBe(true)
        expect(shouldUseNativeHls("", false)).toBe(false)
    })

    it("flags NDI|HX sources so the operator gets a codec hint", () => {
        expect(looksLikeNdiHx("NDI_HX (NDI-26040)")).toBe(true)
        expect(looksLikeNdiHx("EEDSPC (powerpoint  OBS)")).toBe(false)
        expect(ndiReceiveHint("NDI_HX (NDI-26040)", true)).toBe("ndiHxWaiting")
        expect(ndiReceiveHint("EEDSPC (powerpoint  OBS)", false)).toBe("ndiRuntimeMissing")
    })
})
