import { describe, expect, it } from "vitest"
import { joinUrl, toWebSocketUrl } from "./liveListenUrls"

describe("eeds liveListen urls", () => {
    it("joins LAN and Tailscale base URLs with API paths", () => {
        expect(joinUrl("http://192.168.1.148:8095/", "/api/state")).toBe("http://192.168.1.148:8095/api/state")
        expect(joinUrl("https://eeds-docker.tail974824.ts.net:8447", "api/agendas")).toBe("https://eeds-docker.tail974824.ts.net:8447/api/agendas")
    })

    it("converts HTTP base URLs to the live websocket endpoint", () => {
        expect(toWebSocketUrl("http://192.168.1.148:8095", "/ws/live")).toBe("ws://192.168.1.148:8095/ws/live")
        expect(toWebSocketUrl("https://eeds-docker.tail974824.ts.net:8447", "/ws/live")).toBe("wss://eeds-docker.tail974824.ts.net:8447/ws/live")
    })
})
