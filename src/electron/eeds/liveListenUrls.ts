export function joinUrl(baseUrl: string, path: string) {
    const base = (baseUrl || "").trim().replace(/\/+$/, "")
    const suffix = path.startsWith("/") ? path : `/${path}`
    return `${base}${suffix}`
}

export function toWebSocketUrl(baseUrl: string, path: string) {
    const httpUrl = joinUrl(baseUrl, path)
    if (httpUrl.startsWith("https://")) return `wss://${httpUrl.slice("https://".length)}`
    if (httpUrl.startsWith("http://")) return `ws://${httpUrl.slice("http://".length)}`
    if (httpUrl.startsWith("wss://") || httpUrl.startsWith("ws://")) return httpUrl
    return `ws://${httpUrl}`
}
