import { describe, expect, it } from "vitest"
import { shouldUseNativeHls } from "./hlsPlayer"
import { applyUrlCredentials, cameraPrefersPreviewUrl, cameraReconnectDelay, cameraSessionKey, camerasToPrewarm, classifyStreamUrl, DEFAULT_KEEP_CAMERAS_CONNECTED, DEFAULT_NETWORK_CAMERAS, defaultsContainSecrets, deriveHlsFallbackUrl, enabledNetworkCameras, looksLikeNdiHx, ndiReceiveHint, playableCameraUrls, readCameraConnectionSettings, readNetworkCameras } from "./networkCameras"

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
        expect(cameras[0].previewUrl).toBe("")
    })

    it("keeps cameras connected by default and can pre-warm only selected cameras", () => {
        expect(DEFAULT_KEEP_CAMERAS_CONNECTED).toBe(true)
        expect(readCameraConnectionSettings({})).toEqual({ keepCamerasConnected: true, prewarmCameraIds: null })
        expect(readCameraConnectionSettings({ eedsKeepCamerasConnected: false }).keepCamerasConnected).toBe(false)
        const cameras = readNetworkCameras({})
        expect(camerasToPrewarm(cameras, readCameraConnectionSettings({}))).toHaveLength(3)
        expect(camerasToPrewarm(cameras, { keepCamerasConnected: true, prewarmCameraIds: ["eeds-ptz2"] }).map((camera) => camera.id)).toEqual(["eeds-ptz2"])
        expect(camerasToPrewarm(cameras, { keepCamerasConnected: false, prewarmCameraIds: null })).toEqual([])
    })

    it("uses a lower-res preview URL for tiles when one is configured", () => {
        const camera = { ...DEFAULT_NETWORK_CAMERAS[0], previewUrl: "http://192.168.1.148:8889/ptz1-preview/whep" }
        expect(cameraPrefersPreviewUrl(camera, true)).toBe(true)
        expect(cameraPrefersPreviewUrl(camera, false)).toBe(false)
        expect(playableCameraUrls(camera, "preview").primary).toBe("http://192.168.1.148:8889/ptz1-preview/whep")
        expect(playableCameraUrls(camera, "full").primary).toBe("http://192.168.1.148:8889/ptz1/whep")
    })

    it("reconnects dropped cameras with a short backoff", () => {
        expect(cameraReconnectDelay(0)).toBe(300)
        expect(cameraReconnectDelay(1)).toBe(600)
        expect(cameraReconnectDelay(2)).toBe(1200)
        expect(cameraReconnectDelay(8)).toBe(4000)
    })

    it("keeps preview and output streams on separate keys when a preview URL is used", () => {
        expect(cameraSessionKey("eeds-ptz1")).toBe("eeds-ptz1")
        expect(cameraSessionKey("eeds-ptz1", "preview")).toBe("eeds-ptz1::preview")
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
