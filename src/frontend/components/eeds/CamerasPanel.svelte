<script lang="ts">
    import { onDestroy, onMount } from "svelte"
    import { NDI } from "../../../types/Channels"
    import { language, outLocked, outputs, special } from "../../stores"
    import { eedsText } from "../../eeds/i18n"
    import { ensureNetworkCameraDefaults, saveNetworkCameras } from "../../eeds/networkCameraStore"
    import { enabledNetworkCameras, looksLikeNdiHx, ndiReceiveHint, readNetworkCameras, type NetworkCameraFit } from "../../eeds/networkCameras"
    import { clearBackground } from "../output/clear"
    import { findMatchingOut, getFirstActiveOutput, setOutput } from "../helpers/output"
    import { destroy, receive, send } from "../../utils/request"
    import Cameras from "../drawer/live/Cameras.svelte"
    import NetworkCamera from "../output/NetworkCamera.svelte"
    import NDIStream from "../drawer/live/NDIStream.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"

    $: t = (key: string) => eedsText(key, $language)
    $: cameras = enabledNetworkCameras(readNetworkCameras($special))
    $: currentOutput = getFirstActiveOutput($outputs)
    $: liveBackgroundId = currentOutput?.out?.background?.id || currentOutput?.out?.background?.path || ""

    let ndiSources: { name: string; id: string; outputId?: string }[] = []
    let ndiLoading = true
    let ndiAvailable = true
    let ndiTimer: ReturnType<typeof setInterval> | null = null

    const receiveNDI = {
        RECEIVE_LIST: (msg: string) => {
            ndiLoading = false
            if (!msg) {
                ndiAvailable = false
                ndiSources = []
                return
            }
            try {
                const parsed = JSON.parse(msg)
                ndiAvailable = Array.isArray(parsed)
                ndiSources = (Array.isArray(parsed) ? parsed : []).map(({ name, urlAddress, outputId }) => ({ name, id: urlAddress, outputId }))
            } catch {
                ndiAvailable = false
                ndiSources = []
            }
        }
    }

    function refreshNdi() {
        if (!ndiSources.length) ndiLoading = true
        send(NDI, ["RECEIVE_LIST"], { groups: $special?.ndiInputGroups || "" })
    }

    onMount(() => {
        ensureNetworkCameraDefaults()
        receive(NDI, receiveNDI, "EEDS_NDI_DISCOVERY")
        refreshNdi()
        ndiTimer = setInterval(refreshNdi, 8000)
    })

    onDestroy(() => {
        destroy(NDI, "EEDS_NDI_DISCOVERY")
        if (ndiTimer) clearInterval(ndiTimer)
    })

    function sendNetworkCamera(cameraId: string, name: string) {
        if ($outLocked) return
        if (liveBackgroundId === cameraId) clearBackground()
        else setOutput("background", { name, id: cameraId, type: "network" })
    }

    function sendNdi(source: { name: string; id: string }) {
        if ($outLocked) return
        if (liveBackgroundId === source.id) clearBackground()
        else setOutput("background", { name: source.name, id: source.id, type: "ndi" })
    }

    function sendUsbCamera(event: any, cam: any) {
        if ($outLocked || event?.ctrlKey || event?.metaKey) return
        if (liveBackgroundId === cam.id) clearBackground()
        else setOutput("background", { name: cam.name, id: cam.id, cameraGroup: cam.group || cam.cameraGroup, type: "camera" })
    }

    function setFit(fit: NetworkCameraFit) {
        saveNetworkCameras(readNetworkCameras($special).map((camera) => ({ ...camera, fit })))
    }

    $: currentFit = readNetworkCameras($special)[0]?.fit || "cover"
</script>

<div class="panel" data-testid="eeds-cameras">
    <div class="toolbar">
        <strong>{t("cameras")}</strong>
        <div class="fit">
            <MaterialButton isActive={currentFit === "cover"} on:click={() => setFit("cover")}>{t("cameraFitCover")}</MaterialButton>
            <MaterialButton isActive={currentFit === "contain"} on:click={() => setFit("contain")}>{t("cameraFitContain")}</MaterialButton>
        </div>
    </div>
    <p class="hint">{t("camerasHint")}</p>

    <h3>{t("networkCameras")}</h3>
    <div class="grid">
        {#each cameras as camera (camera.id)}
            <button class="tile" class:live={findMatchingOut(camera.id, $outputs) !== null} on:click={() => sendNetworkCamera(camera.id, camera.name)}>
                <NetworkCamera id={camera.id} preview />
                <span>{camera.name}</span>
            </button>
        {/each}
    </div>

    <div class="ndi-head">
        <h3>{t("ndiSources")}</h3>
        <MaterialButton on:click={refreshNdi}>{t("ndiRefresh")}</MaterialButton>
    </div>
    <p class="hint">{t("ndiSourcesHint")}</p>
    {#if ndiLoading}
        <p class="hint">{t("ndiDiscovering")}</p>
    {:else if !ndiSources.length}
        <p class="hint">{ndiAvailable ? t("ndiNone") : t("ndiRuntimeMissing")}</p>
    {:else}
        <div class="grid">
            {#each ndiSources as source (source.id)}
                <div class="tile ndi-tile" class:live={findMatchingOut(source.id, $outputs) !== null}>
                    <NDIStream screen={source} on:click={() => sendNdi(source)} />
                    {#if looksLikeNdiHx(source.name)}
                        <small>{t(ndiReceiveHint(source.name, ndiAvailable))}</small>
                    {/if}
                </div>
            {/each}
        </div>
    {/if}

    <h3>{t("usbCameras")}</h3>
    <div class="grid usb">
        <Cameras on:click={({ detail }) => sendUsbCamera(detail.event, detail.cam)} />
    </div>
</div>

<style>
    .panel {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 8px;
        height: 100%;
        overflow: auto;
    }
    .toolbar,
    .ndi-head,
    .fit {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
    }
    h3 {
        margin: 8px 0 0;
        font-size: 0.85em;
        opacity: 0.85;
    }
    .hint,
    small {
        margin: 0;
        font-size: 0.78em;
        opacity: 0.75;
        line-height: 1.35;
    }
    .grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 8px;
    }
    .tile {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 0;
        border: 2px solid transparent;
        background: #1b1d22;
        color: inherit;
        cursor: pointer;
        text-align: start;
    }
    .tile.live {
        border-color: #8b1e3f;
    }
    .tile span {
        padding: 4px 6px 6px;
        font-size: 0.85em;
    }
    .ndi-tile :global(.main) {
        width: 100% !important;
    }
    .ndi-tile small {
        padding: 0 6px 6px;
    }
</style>
