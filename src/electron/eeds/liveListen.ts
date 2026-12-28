import { WebSocket } from "ws"
import { ToMain } from "../../types/IPC/ToMain"
import { sendToMain } from "../IPC/main"
import { joinUrl, toWebSocketUrl } from "./liveListenUrls"

export type EedsHttpRequest = {
    baseUrl: string
    path: string
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
    body?: any
    timeoutMs?: number
}

export type EedsHttpResponse = {
    ok: boolean
    status: number
    data: any
    error?: string
}

let liveSocket: WebSocket | null = null
let reconnectTimer: NodeJS.Timeout | null = null
let activeBaseUrl = ""
let shouldReconnect = false

export async function eedsHttpRequest(request: EedsHttpRequest): Promise<EedsHttpResponse> {
    const url = joinUrl(request.baseUrl, request.path)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), request.timeoutMs || 12000)

    try {
        const response = await fetch(url, {
            method: request.method || "GET",
            headers: request.body !== undefined ? { "Content-Type": "application/json" } : undefined,
            body: request.body !== undefined ? JSON.stringify(request.body) : undefined,
            signal: controller.signal
        })

        const text = await response.text()
        let data: any = text
        try {
            data = text ? JSON.parse(text) : null
        } catch {
            data = text
        }

        return { ok: response.ok, status: response.status, data, error: response.ok ? undefined : response.statusText }
    } catch (err: any) {
        return { ok: false, status: 0, data: null, error: err?.name === "AbortError" ? "Request timed out" : err?.message || "Request failed" }
    } finally {
        clearTimeout(timeout)
    }
}

export function eedsWsConnect(baseUrl: string) {
    activeBaseUrl = baseUrl
    shouldReconnect = true
    openSocket()
    return { connecting: true }
}

export function eedsWsDisconnect() {
    shouldReconnect = false
    if (reconnectTimer) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
    }
    closeSocket()
    sendToMain(ToMain.EEDS_WS_EVENT, { type: "status", status: "disconnected" })
    return { disconnected: true }
}

function openSocket() {
    closeSocket()
    if (!activeBaseUrl) return

    const wsUrl = toWebSocketUrl(activeBaseUrl, "/ws/live")
    sendToMain(ToMain.EEDS_WS_EVENT, { type: "status", status: "connecting", url: wsUrl })

    try {
        liveSocket = new WebSocket(wsUrl)
    } catch (err: any) {
        sendToMain(ToMain.EEDS_WS_EVENT, { type: "status", status: "error", error: err?.message || "Could not open Live Listen socket" })
        scheduleReconnect()
        return
    }

    liveSocket.on("open", () => {
        sendToMain(ToMain.EEDS_WS_EVENT, { type: "status", status: "connected", url: wsUrl })
    })

    liveSocket.on("message", (raw) => {
        const text = typeof raw === "string" ? raw : raw.toString("utf8")
        let payload: any = text
        try {
            payload = JSON.parse(text)
        } catch {
            payload = { type: "transcript", text }
        }
        sendToMain(ToMain.EEDS_WS_EVENT, { type: "message", payload })
    })

    liveSocket.on("error", (err) => {
        sendToMain(ToMain.EEDS_WS_EVENT, { type: "status", status: "error", error: err?.message || "Live Listen socket error" })
    })

    liveSocket.on("close", () => {
        sendToMain(ToMain.EEDS_WS_EVENT, { type: "status", status: "disconnected" })
        scheduleReconnect()
    })
}

function closeSocket() {
    if (!liveSocket) return
    liveSocket.removeAllListeners()
    try {
        liveSocket.close()
    } catch {
        // ignore close errors
    }
    liveSocket = null
}

function scheduleReconnect() {
    if (!shouldReconnect) return
    if (reconnectTimer) clearTimeout(reconnectTimer)
    reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        if (shouldReconnect) openSocket()
    }, 2500)
}
