import { spawn, type ChildProcess } from "child_process"
import fs from "fs"
import path from "path"
import { WebSocket } from "ws"
import { ToMain } from "../../types/IPC/ToMain"
import { sendToMain } from "../IPC/main"

const DEFAULT_URL = "ws://127.0.0.1:8765"

let sidecarProcess: ChildProcess | null = null
let socket: WebSocket | null = null
let reconnectTimer: NodeJS.Timeout | null = null
let shouldRun = false
let currentLanguage = "en"
let currentModel = "small"

export type FollowSidecarStatus = {
    running: boolean
    connected: boolean
    spawned: boolean
    error?: string
    model?: string
}

function sidecarDir(): string {
    const packaged = path.join(process.resourcesPath || "", "faster-whisper")
    if (fs.existsSync(path.join(packaged, "server.py"))) return packaged
    const fromCwd = path.join(process.cwd(), "sidecar", "faster-whisper")
    if (fs.existsSync(path.join(fromCwd, "server.py"))) return fromCwd
    return path.join(__dirname, "..", "..", "..", "sidecar", "faster-whisper")
}

function pythonCandidates(dir: string): { cmd: string; args: string[] }[] {
    const venvWin = path.join(dir, ".venv", "Scripts", "python.exe")
    const venvNix = path.join(dir, ".venv", "bin", "python")
    const script = path.join(dir, "server.py")
    const modelArgs = ["--model", currentModel, "--device", "cpu", "--compute-type", "int8"]
    const candidates: { cmd: string; args: string[] }[] = []
    if (fs.existsSync(venvWin)) candidates.push({ cmd: venvWin, args: [script, ...modelArgs] })
    if (fs.existsSync(venvNix)) candidates.push({ cmd: venvNix, args: [script, ...modelArgs] })
    if (process.platform === "win32") {
        candidates.push({ cmd: "py", args: ["-3", script, ...modelArgs] })
        candidates.push({ cmd: "python", args: [script, ...modelArgs] })
    } else {
        candidates.push({ cmd: "python3", args: [script, ...modelArgs] })
        candidates.push({ cmd: "python", args: [script, ...modelArgs] })
    }
    return candidates
}

function emit(payload: any) {
    sendToMain(ToMain.EEDS_FOLLOW_EVENT, payload)
}

function spawnSidecar(): boolean {
    if (sidecarProcess && !sidecarProcess.killed) return true
    const dir = sidecarDir()
    if (!fs.existsSync(path.join(dir, "server.py"))) {
        emit({ type: "status", running: false, connected: false, spawned: false, error: "Follow sidecar files were not found" })
        return false
    }

    for (const candidate of pythonCandidates(dir)) {
        try {
            sidecarProcess = spawn(candidate.cmd, candidate.args, { cwd: dir, stdio: ["ignore", "pipe", "pipe"] })
            sidecarProcess.stdout?.on("data", (chunk) => console.info("[follow-sidecar]", String(chunk).trim()))
            sidecarProcess.stderr?.on("data", (chunk) => console.error("[follow-sidecar]", String(chunk).trim()))
            sidecarProcess.on("exit", (code) => {
                sidecarProcess = null
                if (shouldRun) emit({ type: "status", running: false, connected: false, spawned: false, error: `Sidecar exited (${code ?? "unknown"})` })
            })
            return true
        } catch (err: any) {
            sidecarProcess = null
            console.error("Could not spawn follow sidecar with", candidate.cmd, err?.message || err)
        }
    }

    emit({ type: "status", running: false, connected: false, spawned: false, error: "Python was not found. Install the faster-whisper sidecar." })
    return false
}

function connectSocket() {
    if (!shouldRun) return
    closeSocket()
    try {
        socket = new WebSocket(DEFAULT_URL)
    } catch (err: any) {
        emit({ type: "status", running: !!sidecarProcess, connected: false, spawned: !!sidecarProcess, error: err?.message || "Could not open follow socket" })
        scheduleReconnect()
        return
    }

    socket.on("open", () => {
        socket?.send(JSON.stringify({ type: "config", language: currentLanguage, model: currentModel }))
        emit({ type: "status", running: true, connected: true, spawned: !!sidecarProcess, model: currentModel })
    })
    socket.on("message", (raw) => {
        const text = typeof raw === "string" ? raw : raw.toString("utf8")
        try {
            emit({ type: "message", payload: JSON.parse(text) })
        } catch {
            emit({ type: "message", payload: { type: "transcript", text } })
        }
    })
    socket.on("error", (err) => {
        emit({ type: "status", running: !!sidecarProcess, connected: false, spawned: !!sidecarProcess, error: err?.message || "Follow socket error" })
    })
    socket.on("close", () => {
        emit({ type: "status", running: !!sidecarProcess, connected: false, spawned: !!sidecarProcess })
        scheduleReconnect()
    })
}

function scheduleReconnect() {
    if (!shouldRun) return
    if (reconnectTimer) clearTimeout(reconnectTimer)
    reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        if (shouldRun) connectSocket()
    }, 1500)
}

function closeSocket() {
    if (!socket) return
    socket.removeAllListeners()
    try {
        socket.close()
    } catch {
        // ignore
    }
    socket = null
}

export function startFollowSidecar(options: { language?: string; model?: string } = {}): FollowSidecarStatus {
    currentLanguage = options.language || currentLanguage
    currentModel = options.model === "base" ? "base" : "small"
    shouldRun = true
    const spawned = spawnSidecar()
    setTimeout(() => connectSocket(), spawned ? 800 : 0)
    return { running: spawned, connected: false, spawned, model: currentModel }
}

export function stopFollowSidecar(): FollowSidecarStatus {
    shouldRun = false
    if (reconnectTimer) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
    }
    closeSocket()
    if (sidecarProcess) {
        try {
            sidecarProcess.kill()
        } catch {
            // ignore
        }
        sidecarProcess = null
    }
    emit({ type: "status", running: false, connected: false, spawned: false })
    return { running: false, connected: false, spawned: false }
}

export function sendFollowAudio(buffer: Uint8Array | Buffer) {
    if (!socket || socket.readyState !== WebSocket.OPEN || !buffer?.length) return
    socket.send(buffer)
}

export function configureFollowSidecar(options: { language?: string; model?: string }) {
    if (options.language) currentLanguage = options.language
    if (options.model) currentModel = options.model === "base" ? "base" : "small"
    if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "config", language: currentLanguage, model: currentModel }))
    }
}

export function simulateFollowTranscript(text: string) {
    if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "simulate", text }))
        return
    }
    emit({ type: "message", payload: { type: "transcript", text, confidence: 0.99, simulated: true } })
}
