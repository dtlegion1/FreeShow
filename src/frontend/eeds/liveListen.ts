import { get, writable } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import { ToMain } from "../../types/IPC/ToMain"
import { startScripture } from "../components/actions/apiHelper"
import { destroyMain, receiveToMain, requestMain, sendMain } from "../IPC/main"
import { special } from "../stores"
import { DEFAULT_EEDS_BASE_URL, parseAgendas, parseLiveMessage, parseLiveState, type LiveAgenda, type LiveListenMode, type LiveSuggestion, type LiveTranscripts } from "./liveListenParse"

export type LiveListenStatus = "disconnected" | "connecting" | "connected" | "error"

export const liveListenStatus = writable<LiveListenStatus>("disconnected")
export const liveListenError = writable("")
export const liveListenMode = writable<LiveListenMode>("suggest")
export const liveTranscripts = writable<LiveTranscripts>({ en: "", fr: "", ht: "" })
export const liveSuggestions = writable<LiveSuggestion[]>([])
export const liveAgendas = writable<LiveAgenda[]>([])

let listenerId = ""
let pollTimer: NodeJS.Timeout | null = null
let presentedIds = new Set<string>()

export function getEedsBaseUrl() {
    return String(get(special).eedsBaseUrl || DEFAULT_EEDS_BASE_URL).trim() || DEFAULT_EEDS_BASE_URL
}

export function setEedsBaseUrl(url: string) {
    special.update((value) => ({ ...value, eedsBaseUrl: url.trim() }))
}

export async function connectLiveListen() {
    const baseUrl = getEedsBaseUrl()
    liveListenError.set("")
    liveListenStatus.set("connecting")

    if (!listenerId) {
        listenerId = receiveToMain(ToMain.EEDS_WS_EVENT, handleSocketEvent)
    }

    await requestMain(Main.EEDS_WS_CONNECT, { baseUrl })
    await refreshLiveState()
    startPolling()
}

export async function disconnectLiveListen() {
    stopPolling()
    sendMain(Main.EEDS_WS_DISCONNECT)
    liveListenStatus.set("disconnected")
}

export async function refreshLiveState() {
    const response = await requestMain(Main.EEDS_HTTP, { baseUrl: getEedsBaseUrl(), path: "/api/state" })
    if (!response?.ok) {
        if (response?.error) liveListenError.set(response.error)
        return
    }

    applyState(parseLiveState(response.data))
}

export async function setLiveListenMode(mode: LiveListenMode) {
    liveListenMode.set(mode)
    special.update((value) => ({ ...value, eedsLiveMode: mode }))

    const response = await requestMain(Main.EEDS_HTTP, { baseUrl: getEedsBaseUrl(), path: "/api/mode", method: "POST", body: { mode, presentationMode: mode === "auto" ? "auto-present" : "suggest" } })
    if (!response?.ok) {
        liveListenError.set(response?.error || "Could not update Live Listen mode")
        return
    }
    if (response.data) applyState(parseLiveState(response.data))
}

export async function approveSuggestion(suggestion: LiveSuggestion) {
    const response = await requestMain(Main.EEDS_HTTP, { baseUrl: getEedsBaseUrl(), path: `/api/queue/${encodeURIComponent(suggestion.id)}/approve`, method: "POST", body: { id: suggestion.id } })
    if (response && !response.ok && response.status !== 404) {
        liveListenError.set(response.error || "Could not approve verse")
    }
    await presentSuggestion(suggestion)
    liveSuggestions.update((items) => items.filter((item) => item.id !== suggestion.id))
}

export async function dismissSuggestion(suggestion: LiveSuggestion) {
    const response = await requestMain(Main.EEDS_HTTP, { baseUrl: getEedsBaseUrl(), path: `/api/queue/${encodeURIComponent(suggestion.id)}/dismiss`, method: "POST", body: { id: suggestion.id } })
    if (response && !response.ok && response.status !== 404) {
        liveListenError.set(response.error || "Could not dismiss verse")
    }
    liveSuggestions.update((items) => items.filter((item) => item.id !== suggestion.id))
}

export async function presentSuggestion(suggestion: LiveSuggestion) {
    if (!suggestion?.reference) return
    if (presentedIds.has(suggestion.id)) return
    presentedIds.add(suggestion.id)
    await startScripture({ reference: suggestion.reference, play: true })
}

export async function loadAgendas() {
    const response = await requestMain(Main.EEDS_HTTP, { baseUrl: getEedsBaseUrl(), path: "/api/agendas" })
    if (!response?.ok) {
        liveListenError.set(response?.error || "Could not load agendas")
        liveAgendas.set([])
        return []
    }
    const agendas = parseAgendas(response.data)
    liveAgendas.set(agendas)
    return agendas
}

export function restoreLiveListenSettings() {
    const storedMode = get(special).eedsLiveMode
    if (storedMode === "auto" || storedMode === "suggest") liveListenMode.set(storedMode)
}

function handleSocketEvent(event: { type: "status" | "message"; status?: LiveListenStatus; error?: string; payload?: any }) {
    if (event.type === "status") {
        if (event.status) liveListenStatus.set(event.status)
        if (event.error) liveListenError.set(event.error)
        return
    }

    const parsed = parseLiveMessage(event.payload)
    if (parsed.mode) liveListenMode.set(parsed.mode)
    if (parsed.transcripts) mergeTranscripts(parsed.transcripts)
    if (parsed.suggestions) liveSuggestions.set(parsed.suggestions)
    if (parsed.suggestion) upsertSuggestion(parsed.suggestion)

    const shouldAutoPresent = get(liveListenMode) === "auto" && (parsed.autoPresent || parsed.suggestion)
    if (shouldAutoPresent) presentSuggestion(shouldAutoPresent)
}

function applyState(state: ReturnType<typeof parseLiveState>) {
    liveListenMode.set(state.mode)
    mergeTranscripts(state.transcripts)
    if (state.suggestions.length) liveSuggestions.set(state.suggestions)
    if (state.mode === "auto") {
        state.suggestions.forEach((suggestion) => presentSuggestion(suggestion))
    }
}

function mergeTranscripts(next: LiveTranscripts) {
    liveTranscripts.update((current) => ({
        en: next.en || current.en,
        fr: next.fr || current.fr,
        ht: next.ht || current.ht
    }))
}

function upsertSuggestion(suggestion: LiveSuggestion) {
    liveSuggestions.update((items) => {
        if (items.some((item) => item.id === suggestion.id)) return items.map((item) => (item.id === suggestion.id ? suggestion : item))
        return [suggestion, ...items].slice(0, 20)
    })
}

function startPolling() {
    stopPolling()
    pollTimer = setInterval(() => {
        refreshLiveState()
    }, 4000)
}

function stopPolling() {
    if (!pollTimer) return
    clearInterval(pollTimer)
    pollTimer = null
}

export function teardownLiveListen() {
    stopPolling()
    if (listenerId) {
        destroyMain(listenerId)
        listenerId = ""
    }
}
