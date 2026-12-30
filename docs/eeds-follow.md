# EEDS Presenter follow mode

Follow mode listens to a local microphone or the X32 USB line-in, transcribes speech with **faster-whisper on this computer**, and suggests the matching song slide or Bible verse. Nothing is sent to a cloud speech API.

Default is **suggest only**. Auto-follow stays off until an operator turns it on. Even then, Presenter jumps only when confidence is high, and **Undo** restores the previous slide.

## What it matches

1. The current project / service agenda first. Synced services are projects named `Service YYYY-MM-DD`.
2. The song library (titles and lyric lines from the local text cache).
3. Bible references spoken aloud, for example `Jean 3:16`, `Jn 3:16`, `John 3 verse 16`, or `Jan 3 vèse 16`.

Matching is fuzzy. The Follow panel shows the transcript, the suggested slide, the match scope, and a confidence score.

## Languages and models

- Models: **small** (default) or **base**. Both run on CPU with int8.
- Languages: English (`en`), French (`fr`), Haitian Creole (`ht`), or auto.
- **Whisper’s Haitian Creole support is weak.** Church Creole is often mixed with French. If Creole decoding fails, the sidecar retries in French. Prefer a close mic or a clean X32 USB feed, and keep auto-follow off for Creole until the booth has tested it.

## Start the sidecar on eeds-live (Windows)

1. Install Python 3.12 from [https://www.python.org/downloads/](https://www.python.org/downloads/).
2. Open PowerShell in the Presenter install folder, or in this repository’s `sidecar/faster-whisper` folder.
3. Install once:

```powershell
powershell -ExecutionPolicy Bypass -File .\install-windows.ps1
```

4. Start the sidecar before or during the service:

```powershell
powershell -ExecutionPolicy Bypass -File .\start-windows.ps1
```

The sidecar listens only on `ws://127.0.0.1:8765`. The first start downloads the selected faster-whisper model.

EEDS Presenter also tries to start the sidecar itself if Python and the sidecar files are available.

## Operate

1. Open the **Follow** tab on the right.
2. Choose the audio input: a pulpit mic, or the X32 USB line-in.
3. Choose language and model.
4. Click **Listen**.
5. Read the suggestion. Click **Show suggestion** to send it live, or **Dismiss**.
6. Turn on **Auto-follow** only after the booth is happy with the suggestions.
7. Click **Undo** to return to the previous live slide.

A **Test phrase** box can exercise matching without a microphone.

## Local API

If the FreeShow local API is enabled (default WebSocket `5505` / REST `5506`):

| Action             | Purpose                                                          |
| ------------------ | ---------------------------------------------------------------- |
| `get_follow_state` | Listening state, transcript, suggestion, confidence, auto-follow |
| `follow_approve`   | Send the current suggestion live                                 |
| `follow_undo`      | Restore the previous live slide                                  |
| `follow_set_mode`  | `{ "value": "suggest" }` or `{ "value": "auto" }`                |

This stays inside EEDS Presenter. The separate `EEDS-AI-Operator` gateway is not required.

## What still needs real hardware

Live recognition from a pulpit mic or the X32 USB input, Haitian Creole accuracy in the room, and Windows sidecar install on `eeds-live` must be tested on the church machines.
