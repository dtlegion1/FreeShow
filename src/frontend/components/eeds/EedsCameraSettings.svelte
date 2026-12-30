<script lang="ts">
    import { language, special } from "../../stores"
    import { eedsText } from "../../eeds/i18n"
    import { addNetworkCamera, ensureNetworkCameraDefaults, removeNetworkCamera, saveNetworkCameras } from "../../eeds/networkCameraStore"
    import { readNetworkCameras, type NetworkCamera } from "../../eeds/networkCameras"
    import Title from "../input/Title.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import MaterialTextInput from "../inputs/MaterialTextInput.svelte"
    import MaterialToggleSwitch from "../inputs/MaterialToggleSwitch.svelte"
    import MaterialDropdown from "../inputs/MaterialDropdown.svelte"

    $: t = (key: string) => eedsText(key, $language)
    $: cameras = readNetworkCameras($special)
    $: if ($special && !Array.isArray($special.eedsNetworkCameras)) ensureNetworkCameraDefaults()

    const fitOptions = [
        { value: "cover", label: "Cover (fill screen)" },
        { value: "contain", label: "Contain (show all)" }
    ]

    function update(index: number, partial: Partial<NetworkCamera>) {
        const next = cameras.map((camera, i) => (i === index ? { ...camera, ...partial } : camera))
        saveNetworkCameras(next)
    }
</script>

<div class="eeds-cameras" data-testid="eeds-camera-settings">
    <Title label={t("cameraSettingsTitle")} icon="camera" />
    <p class="hint">{t("cameraSettingsHint")}</p>

    {#each cameras as camera, index (camera.id)}
        <div class="card">
            <MaterialToggleSwitch label={t("cameraEnabled")} checked={camera.enabled} defaultValue={true} on:change={(e) => update(index, { enabled: e.detail })} />
            <MaterialTextInput label={t("cameraName")} value={camera.name} defaultValue={camera.name} on:change={(e) => update(index, { name: e.detail })} />
            <MaterialTextInput label={t("cameraUrl")} value={camera.url} defaultValue="" on:change={(e) => update(index, { url: e.detail })} />
            <MaterialTextInput label={t("cameraFallback")} value={camera.fallbackUrl} defaultValue="" on:change={(e) => update(index, { fallbackUrl: e.detail })} />
            <MaterialTextInput label={t("cameraRtspLabel")} value={camera.rtspUrl} defaultValue="" on:change={(e) => update(index, { rtspUrl: e.detail })} />
            <MaterialTextInput label={t("cameraUser")} value={camera.username} defaultValue="" on:change={(e) => update(index, { username: e.detail })} />
            <MaterialTextInput label={t("cameraPassword")} value={camera.password} defaultValue="" on:change={(e) => update(index, { password: e.detail })} />
            <MaterialDropdown label={t("cameraFit")} value={camera.fit} options={fitOptions} on:change={(e) => update(index, { fit: e.detail === "contain" ? "contain" : "cover" })} />
            <MaterialButton on:click={() => removeNetworkCamera(camera.id)}>{t("cameraRemove")}</MaterialButton>
        </div>
    {/each}

    <MaterialButton on:click={() => addNetworkCamera()}>{t("cameraAdd")}</MaterialButton>
    <p class="hint">{t("cameraNdiHint")}</p>
</div>

<style>
    .eeds-cameras {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 18px;
        padding-bottom: 12px;
        border-bottom: 1px solid var(--primary-lighter);
    }
    .card {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 8px;
        background: var(--primary-darker);
        border-radius: 4px;
    }
    .hint {
        margin: 0;
        font-size: 0.85em;
        opacity: 0.75;
        line-height: 1.4;
    }
</style>
