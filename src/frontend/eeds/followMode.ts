import { get, writable } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import { ToMain } from "../../types/IPC/ToMain"
import { getLayoutRef } from "../components/helpers/show"
import { getFirstActiveOutput, setOutput } from "../components/helpers/output"
import { updateOut } from "../components/helpers/showActions"
import { loadShows } from "../components/helpers/setShow"
import { getSlideText } from "../components/edit/scripts/textStyle"
import { destroyMain, receiveToMain, requestMain, sendMain } from "../IPC/main"
import { activeProject, activeShow, outLocked, projects, shows, showsCache, special, textCache } from "../stores"
import { sendBibleLive } from "./actions"
import { FOLLOW_AUTO_THRESHOLD, matchFollowTranscript, shouldAutoFollow, whisperLanguageForFollow, type FollowMatch, type FollowSlide } from "./followMatch"

export type FollowListenStatus = "idle" | "starting" | "listening" | "error"

export type FollowState = {
    status: FollowListenStatus
    error: string
    transcript: string
    language: string
    model: "small" | "base"
    deviceId: string
    autoFollow: boolean
    match: FollowMatch | null
    sidecarConnected: boolean
}

export const followState = writable<FollowState>({
    status: "idle",
    error: "",
    transcript: "",
    language: "en",
    model: "small",
    deviceId: "",
    autoFollow: false,
    match: null,
    sidecarConnected: false
})

type UndoSlide = { showId: string; index: number; layout?: string } | null

let listenerId = ""
let mediaStream: MediaStream | null = null
let audioContext: AudioContext | null = null
let processor: ScriptProcessorNode | null = null
let undoSlide: UndoSlide = null
let lastAutoKey = ""

export function getFollowState(): FollowState {
    return get(followState)
}

export function restoreFollowSettings() {
    const stored = get(special)
    followState.update((state) => ({
        ...state,
        language: stored.eedsFollowLanguage || state.language,
        model: stored.eedsFollowModel === "base" ? "base" : "small",
        deviceId: stored.eedsFollowDevice || "",
        autoFollow: stored.eedsFollowAuto === true
    }))
}

export function setFollowOptions(options: Partial<Pick<FollowState, "language" | "model" | "deviceId" | "autoFollow">>) {
    followState.update((state) => ({ ...state, ...options, autoFollow: options.autoFollow ?? state.autoFollow }))
    const current = get(followState)
    special.update((value) => ({
        ...value,
        eedsFollowLanguage: current.language,
        eedsFollowModel: current.model,
        eedsFollowDevice: current.deviceId,
        eedsFollowAuto: current.autoFollow
    }))
    sendMain(Main.EEDS_FOLLOW_CONFIG, { language: whisperLanguageForFollow(current.language).code || current.language, model: current.model })
}

export async function listFollowInputs(): Promise<{ id: string; label: string }[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return []
    const devices = await navigator.mediaDevices.enumerateDevices()
    return devices.filter((device) => device.kind === "audioinput").map((device, index) => ({ id: device.deviceId, label: device.label || `Input ${index + 1}` }))
}

export async function startFollowListen() {
    restoreFollowSettings()
    followState.update((state) => ({ ...state, status: "starting", error: "" }))
    ensureListener()

    const current = get(followState)
    await requestMain(Main.EEDS_FOLLOW_START, { language: whisperLanguageForFollow(current.language).code || current.language, model: current.model })

    try {
        await startAudioCapture(current.deviceId)
        followState.update((state) => ({ ...state, status: "listening" }))
    } catch (err: any) {
        followState.update((state) => ({ ...state, status: "error", error: err?.message || "Could not open the audio input" }))
    }
}

export function stopFollowListen() {
    stopAudioCapture()
    sendMain(Main.EEDS_FOLLOW_STOP)
    followState.update((state) => ({ ...state, status: "idle", sidecarConnected: false }))
}

export function simulateFollowPhrase(text: string) {
    sendMain(Main.EEDS_FOLLOW_SIMULATE, { text })
    handleTranscript(text)
}

export async function approveFollowMatch(match = get(followState).match) {
    if (!match || get(outLocked)) return false
    rememberUndo()
    if (match.scope === "bible" && match.reference) return sendBibleLive(match.reference)
    if (!match.showId) return false

    await loadShows([match.showId])
    activeShow.set({ id: match.showId, type: "show" })
    const layoutRef = getLayoutRef(match.showId)
    const index = findBestSlideIndex(match.showId, match.text, match.index)
    if (!layoutRef[index]) return false
    const layoutId = get(showsCache)[match.showId]?.settings?.activeLayout
    updateOut(match.showId, index, layoutRef)
    setOutput("slide", { id: match.showId, layout: layoutId, index, line: 0 })
    return true
}

export async function undoFollowMatch() {
    if (!undoSlide || get(outLocked)) return false
    const previous = undoSlide
    undoSlide = null
    await loadShows([previous.showId])
    activeShow.set({ id: previous.showId, type: "show" })
    const layoutRef = getLayoutRef(previous.showId)
    if (!layoutRef[previous.index]) return false
    updateOut(previous.showId, previous.index, layoutRef)
    setOutput("slide", { id: previous.showId, layout: previous.layout, index: previous.index, line: 0 })
    return true
}

export function dismissFollowMatch() {
    followState.update((state) => ({ ...state, match: null }))
}

export function teardownFollowMode() {
    stopAudioCapture()
    if (listenerId) {
        destroyMain(listenerId)
        listenerId = ""
    }
}

function ensureListener() {
    if (listenerId) return
    listenerId = receiveToMain(ToMain.EEDS_FOLLOW_EVENT, (event: any) => {
        if (event?.type === "status") {
            followState.update((state) => ({
                ...state,
                sidecarConnected: !!event.connected,
                error: event.error || (event.connected ? "" : state.error)
            }))
            return
        }
        const payload = event?.payload
        if (payload?.type === "error") {
            followState.update((state) => ({ ...state, error: payload.error || "Follow sidecar error" }))
            return
        }
        if (payload?.type === "transcript" && payload.text) handleTranscript(String(payload.text))
    })
}

function handleTranscript(text: string) {
    const slides = buildFollowIndex()
    const match = matchFollowTranscript(text, slides)
    followState.update((state) => ({ ...state, transcript: text, match }))
    if (shouldAutoFollow(match, get(followState).autoFollow)) {
        const key = `${match?.showId}:${match?.index}:${match?.reference || match?.text}`
        if (key !== lastAutoKey) {
            lastAutoKey = key
            approveFollowMatch(match)
        }
    }
}

function buildFollowIndex(): FollowSlide[] {
    const slides: FollowSlide[] = []
    const projectId = get(activeProject)
    const project = projectId ? get(projects)[projectId] : null
    const agendaIds = new Set((project?.shows || []).map((item) => item.id).filter(Boolean))
    const cache = get(textCache) || {}
    const showList = get(shows) || {}

    const addShow = (showId: string, scope: "agenda" | "library") => {
        const name = showList[showId]?.name || get(showsCache)[showId]?.name || showId
        const loaded = get(showsCache)[showId]
        if (loaded?.slides) {
            const layoutRef = getLayoutRef(showId)
            layoutRef.forEach((ref, index) => {
                const slide = loaded.slides[ref.id]
                const text = getSlideText(slide || null)
                if (text.trim()) slides.push({ showId, showName: name, index, text, scope })
            })
            return
        }
        const lyrics = String(cache[showId] || "")
        lyrics
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
            .forEach((line, index) => slides.push({ showId, showName: name, index, text: line, scope }))
        if (name) slides.push({ showId, showName: name, index: 0, text: name, scope })
    }

    agendaIds.forEach((id) => addShow(id, "agenda"))
    Object.keys(showList).forEach((id) => {
        if (!agendaIds.has(id)) addShow(id, "library")
    })
    return slides
}

function findBestSlideIndex(showId: string, text: string, fallback: number) {
    const loaded = get(showsCache)[showId]
    if (!loaded?.slides) return fallback
    const layoutRef = getLayoutRef(showId)
    let bestIndex = fallback
    let bestScore = 0
    layoutRef.forEach((ref, index) => {
        const slideText = getSlideText(loaded.slides[ref.id] || null)
        const match = matchFollowTranscript(text, [{ showId, showName: "", index, text: slideText, scope: "agenda" }])
        if (match && match.confidence > bestScore) {
            bestScore = match.confidence
            bestIndex = index
        }
    })
    return bestIndex
}

function rememberUndo() {
    const output = getFirstActiveOutput()
    const slide = output?.out?.slide
    if (slide?.id) undoSlide = { showId: slide.id, index: slide.index || 0, layout: slide.layout }
}

async function startAudioCapture(deviceId: string) {
    stopAudioCapture()
    mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId ? { deviceId: { exact: deviceId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false } : { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    })
    audioContext = new AudioContext()
    const source = audioContext.createMediaStreamSource(mediaStream)
    processor = audioContext.createScriptProcessor(4096, 1, 1)
    const inputRate = audioContext.sampleRate
    processor.onaudioprocess = (event) => {
        const input = event.inputBuffer.getChannelData(0)
        const pcm = downsampleTo16k(input, inputRate)
        if (pcm.byteLength) sendMain(Main.EEDS_FOLLOW_AUDIO, { buffer: pcm })
    }
    source.connect(processor)
    processor.connect(audioContext.destination)
}

function stopAudioCapture() {
    processor?.disconnect()
    processor = null
    audioContext?.close().catch(() => undefined)
    audioContext = null
    mediaStream?.getTracks().forEach((track) => track.stop())
    mediaStream = null
}

function downsampleTo16k(input: Float32Array, inputRate: number): Uint8Array {
    if (!input.length) return new Uint8Array()
    const ratio = inputRate / 16000
    const length = Math.floor(input.length / ratio)
    const pcm = new Int16Array(length)
    for (let i = 0; i < length; i++) {
        const sample = input[Math.floor(i * ratio)] || 0
        const clipped = Math.max(-1, Math.min(1, sample))
        pcm[i] = clipped < 0 ? clipped * 0x8000 : clipped * 0x7fff
    }
    return new Uint8Array(pcm.buffer)
}

export { FOLLOW_AUTO_THRESHOLD }
