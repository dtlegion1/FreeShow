# EEDS Presenter live cameras and NDI sources

EEDS Presenter can put a church camera or an OBS program feed on the projector as a live background. Lyrics and scripture stay on the slide layer above that background.

Electron cannot play RTSP. The three FoMaKo PTZ cameras are restreamed by MediaMTX on the church LAN, then played as low-latency WebRTC. OBS and NDI cameras are received with FreeShow’s existing `grandiose` NDI input.

## Operate

1. Open the **Cameras** tab in the left library.
2. Click **PTZ 1**, **PTZ 2**, or **PTZ 3** to send that camera to the projector. With **Keep cameras connected** on, the picture should appear immediately.
3. Click an **NDI** tile, such as **EEDSPC (powerpoint  OBS)** or **NDI_HX (NDI-26040)**, to send that source instead.
4. Send a song or Bible slide as usual. The text overlays the live background.
5. Use **Clear media** to take the camera off the projector. Use **Cover** or **Contain** to fill the screen or show the whole frame.
6. If a camera is offline, the tile shows a message and retries. Presenter stays open.

USB cameras already attached to `eeds-live` still appear under **USB cameras**.

## Settings

**Settings → Connection → Network cameras** holds the list. Each camera has:

- Name
- WebRTC / playable URL (WHEP preferred)
- Optional lower-res preview URL
- HLS fallback URL
- Optional RTSP URL, stored for reference only
- Optional username and password
- Cover or contain
- **Keep cameras connected** (default on)
- **Keep this camera connected** for each camera (default on)

Presenter uses WebRTC/WHEP first on the church LAN. It does not wait for ICE gathering to finish and does not use an external STUN server. HLS is only the fallback if WHEP fails.

With **Keep cameras connected** on, Presenter holds muted background connections to the selected cameras in both the operator window and the projector window. Clicking **PTZ 1**, **PTZ 2**, or **PTZ 3** then reuses that stream instead of opening a new one. If a stream drops, Presenter reconnects with a short backoff and keeps showing the last frame.

Three 1080p decodes can load the presentation PC. Uncheck **Keep this camera connected** for cameras you rarely send live, or add a lower-res preview URL if MediaMTX publishes one.

Defaults point at MediaMTX on `192.168.1.148`:

- `http://192.168.1.148:8889/ptz1/whep`
- `http://192.168.1.148:8889/ptz2/whep`
- `http://192.168.1.148:8889/ptz3/whep`

Do not put camera passwords in the repository. If a playable URL needs auth, enter it in these settings.

## MediaMTX paths

Add these paths on the MediaMTX server at `192.168.1.148`. If a camera requires login, put the credentials in the **server** source URL, not in this repo.

```yaml
webrtc: yes
webrtcAddress: :8889
webrtcAllowOrigin: "*"
hls: yes
hlsAddress: :8888
hlsAllowOrigin: "*"
webrtcAdditionalHosts: [192.168.1.148]

paths:
  ptz1:
    source: rtsp://192.168.1.152:554/live/av1
    sourceOnDemand: yes
  ptz2:
    source: rtsp://192.168.1.123:554/live/av1
    sourceOnDemand: yes
  ptz3:
    source: rtsp://192.168.1.253:554/live/av0
    sourceOnDemand: yes
```

If the cameras require RTSP authentication, use:

```yaml
source: rtsp://USER:PASSWORD@192.168.1.152:554/live/av1
```

Presenter then reads:

- WebRTC WHEP: `http://192.168.1.148:8889/ptz1/whep`
- HLS fallback: `http://192.168.1.148:8888/ptz1/index.m3u8`

On the same LAN, also allow UDP/TCP 8189 if WebRTC ICE cannot connect.

H.264 without B-frames is the most compatible camera encode for Chromium WebRTC. If a camera sends H.265, enable a MediaMTX transcode or switch the camera to H.264.

## OBS / DistroAV on EEDSPC

OBS runs on **EEDSPC** (`192.168.1.15`) with the DistroAV / obs-ndi plugin.

1. In OBS, open **Tools → DistroAV NDI Settings** (older builds: **NDI Output settings**).
2. Enable **Main Output**.
3. The church Main Output name is `powerpoint  OBS` (two spaces between `powerpoint` and `OBS`). NDI advertises that feed as `EEDSPC (powerpoint  OBS)`. Keep that exact name, including the two spaces.
4. Leave Preview / Aux outputs off unless you also want those feeds.
5. Keep EEDSPC and `eeds-live` on `192.168.1.0/24`. NDI discovery is local LAN traffic.

In Presenter, open **Cameras**, wait for discovery or click **Refresh**, then click the OBS source.

## NDI receive and NDI|HX

Receiving uses the same `grandiose` / NDI runtime stack FreeShow already uses for NDI. The Windows package unpacks `grandiose` so the native module can load.

Full NDI sources such as OBS DistroAV Main Output are the normal path. PTZ 1 can also appear as **NDI_HX (NDI-26040)**. NDI|HX is decoded by the NDI runtime. If that source is discovered but no frames arrive, Presenter shows a wait message and keeps running. Install the free NDI Runtime from [https://ndi.video/](https://ndi.video/) on `eeds-live` if HX or discovery fails.

NDI® is a registered trademark of Vizrt NDI AB.

## What still needs the church machines

This environment cannot reach `192.168.1.148` or the PTZ cameras. Confirm WebRTC playback, camera switching, lyric overlay, OBS NDI pickup, and the Windows installer on `eeds-live`.
