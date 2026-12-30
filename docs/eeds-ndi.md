# EEDS Presenter NDI output

EEDS Presenter can send the audience output, and optionally the stage output, as NDI® sources on the church LAN. OBS on **EEDSPC** (`192.168.1.15`) can add those sources and key the lyric overlay with alpha.

This reuses FreeShow’s existing NDI sender (`grandiose` + the NDI runtime). It does not add a second NDI stack.

## Turn NDI on

1. Open **Settings** (gear) → **General**.
2. Under **NDI output**, turn on **Send NDI output**.
3. Leave the source name as **EEDS Presenter**, or type another name.
4. Turn on **Also send stage display** if the singers’ stage view should appear in OBS as **EEDS Presenter Stage**.
5. Alpha is always on for these sources so lyrics can sit over a camera or background in OBS.

The same controls are also available per output under **Settings → Display settings** after NDI is enabled.

## OBS on EEDSPC

1. Install the free **NDI Tools** / NDI runtime if OBS does not already list NDI sources: [https://ndi.video/tools/](https://ndi.video/tools/).
2. In OBS, add **NDI Source**.
3. Choose **EEDS Presenter** (audience / lyrics) or **EEDS Presenter Stage**.
4. Enable alpha / transparency on the NDI source if OBS offers that option. Lyrics are sent with an alpha channel.

The booth PC (`eeds-live`) and EEDSPC must be on the same LAN (`192.168.1.0/24`). NDI discovery uses the local network; it is not routed over Tailscale by default.

Receiving the OBS program feed is a separate direction: Presenter’s **Cameras** tab discovers OBS on EEDSPC as `EEDSPC (powerpoint  OBS)`. The DistroAV Main Output name is `powerpoint  OBS`, with two spaces. See [eeds-cameras.md](eeds-cameras.md).

## Windows installer

The existing GitHub Actions workflow **Windows installer** builds an unsigned NSIS `.exe` for Windows x64:

- Workflow: `.github/workflows/windows-installer.yml`
- Artifact name: `eeds-presenter-windows-x64`
- Typical file: `FreeShow-1.6.9-beta.1-x64.exe`

Install it on `eeds-live` the same way as the current build: download the artifact, run the installer, and launch EEDS Presenter.

The Windows package unpacks `grandiose` so the NDI native module and `Processing.NDI.Lib.x64.dll` can load. If NDI still fails to start, install the free NDI 6 Runtime from [https://ndi.video/](https://ndi.video/).

## License caveat

- FreeShow and this fork are **GPL-3.0**.
- `grandiose` is **Apache-2.0**.
- The NDI SDK and runtime are **not open source**. They are royalty-free under Vizrt NDI AB’s SDK license, which allows redistributing the runtime DLLs with an application if that license is followed.
- Required notice: **NDI® is a registered trademark of Vizrt NDI AB**. Link: [https://ndi.video/](https://ndi.video/).
- No paid NDI Advanced SDK is used.

## What still needs real hardware

Sending NDI from this Linux environment can start the sender, but picking up **EEDS Presenter** in OBS on EEDSPC, confirming alpha over a camera, and checking the Windows installer on `eeds-live` must be done on the church machines.
