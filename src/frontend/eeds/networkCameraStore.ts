import { get } from "svelte/store"
import { media, special } from "../stores"
import { DEFAULT_NETWORK_CAMERAS, emptyNetworkCamera, findNetworkCamera, normalizeNetworkCamera, readCameraConnectionSettings, readNetworkCameras, type CameraConnectionSettings, type NetworkCamera } from "./networkCameras"

export function getNetworkCameras(): NetworkCamera[] {
    return readNetworkCameras(get(special))
}

export function saveNetworkCameras(cameras: NetworkCamera[]): NetworkCamera[] {
    const next = cameras.map((camera, index) => normalizeNetworkCamera(camera, `eeds-cam-${index + 1}`)).filter(Boolean) as NetworkCamera[]
    special.update((value) => ({ ...value, eedsNetworkCameras: next }))
    next.forEach((camera) => applyCameraFit(camera))
    return next
}

export function ensureNetworkCameraDefaults(): NetworkCamera[] {
    const stored = get(special)
    if (Array.isArray(stored?.eedsNetworkCameras)) return readNetworkCameras(stored)
    return saveNetworkCameras(DEFAULT_NETWORK_CAMERAS.map((camera) => ({ ...camera })))
}

export function updateNetworkCamera(id: string, partial: Partial<NetworkCamera>): NetworkCamera[] {
    const cameras = getNetworkCameras().map((camera) => (camera.id === id ? ({ ...camera, ...partial, id: camera.id } as NetworkCamera) : camera))
    return saveNetworkCameras(cameras)
}

export function addNetworkCamera(): NetworkCamera[] {
    return saveNetworkCameras([...getNetworkCameras(), emptyNetworkCamera()])
}

export function removeNetworkCamera(id: string): NetworkCamera[] {
    return saveNetworkCameras(getNetworkCameras().filter((camera) => camera.id !== id))
}

export function applyCameraFit(camera: NetworkCamera): void {
    media.update((all) => {
        all[camera.id] = { ...(all[camera.id] || {}), name: camera.name, fit: camera.fit }
        return all
    })
}

export function cameraById(id: string): NetworkCamera | undefined {
    return findNetworkCamera(getNetworkCameras(), id)
}

export function getCameraConnectionSettings(): CameraConnectionSettings {
    return readCameraConnectionSettings(get(special))
}

export function saveCameraConnectionSettings(partial: Partial<CameraConnectionSettings>): CameraConnectionSettings {
    const current = getCameraConnectionSettings()
    const next: CameraConnectionSettings = {
        keepCamerasConnected: partial.keepCamerasConnected ?? current.keepCamerasConnected,
        prewarmCameraIds: partial.prewarmCameraIds === undefined ? current.prewarmCameraIds : partial.prewarmCameraIds
    }
    special.update((value) => ({
        ...value,
        eedsKeepCamerasConnected: next.keepCamerasConnected,
        eedsPrewarmCameraIds: next.prewarmCameraIds
    }))
    return next
}
