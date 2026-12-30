<script lang="ts">
    import { onDestroy, onMount } from "svelte"
    import { language } from "../../stores"
    import { eedsText } from "../../eeds/i18n"
    import { approveFollowMatch, dismissFollowMatch, followState, listFollowInputs, restoreFollowSettings, setFollowOptions, simulateFollowPhrase, startFollowListen, stopFollowListen, teardownFollowMode, undoFollowMatch } from "../../eeds/followMode"
    import { whisperLanguageForFollow } from "../../eeds/followMatch"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import MaterialToggleSwitch from "../inputs/MaterialToggleSwitch.svelte"

    $: t = (key: string) => eedsText(key, $language)
    $: creoleNote = whisperLanguageForFollow(followLanguage).note

    let inputs: { id: string; label: string }[] = []
    let testPhrase = ""
    let deviceId = ""
    let followLanguage = "en"
    let model: "small" | "base" = "small"

    onMount(async () => {
        restoreFollowSettings()
        deviceId = $followState.deviceId
        followLanguage = $followState.language
        model = $followState.model
        inputs = await listFollowInputs()
    })

    onDestroy(() => {
        teardownFollowMode()
    })

    async function refreshInputs() {
        inputs = await listFollowInputs()
    }
</script>

<div class="panel" data-testid="eeds-follow">
    <div class="header">
        <strong>{t("followTitle")}</strong>
        <span class="status {$followState.status}">{$followState.status}</span>
    </div>
    <p class="hint">{t("followHint")}</p>

    <label>
        {t("followInput")}
        <select bind:value={deviceId} on:change={() => setFollowOptions({ deviceId })}>
            <option value="">{t("followDefaultInput")}</option>
            {#each inputs as input}
                <option value={input.id}>{input.label}</option>
            {/each}
        </select>
    </label>
    <div class="row">
        <MaterialButton on:click={refreshInputs}>{t("followRefreshInputs")}</MaterialButton>
    </div>

    <label>
        {t("followLanguage")}
        <select bind:value={followLanguage} on:change={() => setFollowOptions({ language: followLanguage })}>
            <option value="en">English</option>
            <option value="fr">Français</option>
            <option value="ht">Kreyòl ayisyen</option>
            <option value="auto">Auto</option>
        </select>
    </label>

    <p class="warn" data-testid="eeds-follow-creole-warn">{t("followCreoleWarn")}</p>
    {#if followLanguage === "ht"}
        <p class="hint">{creoleNote}</p>
    {/if}

    <label>
        {t("followModel")}
        <select bind:value={model} on:change={() => setFollowOptions({ model })}>
            <option value="small">small</option>
            <option value="base">base</option>
        </select>
    </label>

    <div class="row">
        {#if $followState.status === "listening" || $followState.status === "starting"}
            <MaterialButton on:click={stopFollowListen}>{t("followStop")}</MaterialButton>
        {:else}
            <MaterialButton dark on:click={startFollowListen}>{t("followListen")}</MaterialButton>
        {/if}
        <MaterialButton on:click={undoFollowMatch}>{t("followUndo")}</MaterialButton>
    </div>

    <MaterialToggleSwitch label={t("followAuto")} checked={$followState.autoFollow} defaultValue={false} on:change={(e) => setFollowOptions({ autoFollow: e.detail })} />
    <p class="hint">{$followState.autoFollow ? t("followAutoOn") : t("followAutoOff")}</p>

    {#if $followState.error}
        <p class="error">{$followState.error}</p>
    {/if}

    <div class="card">
        <span>{t("followTranscript")}</span>
        <p>{$followState.transcript || t("followWaiting")}</p>
    </div>

    <div class="card" data-testid="eeds-follow-suggestion">
        <span>{t("followSuggestion")}</span>
        {#if $followState.match}
            <strong>{$followState.match.showName || $followState.match.reference}</strong>
            <p>{$followState.match.text}</p>
            <p>{t("followConfidence")}: {Math.round($followState.match.confidence * 100)}% · {$followState.match.scope}</p>
            <div class="row">
                <MaterialButton dark on:click={() => approveFollowMatch()}>{t("followShow")}</MaterialButton>
                <MaterialButton on:click={dismissFollowMatch}>{t("followDismiss")}</MaterialButton>
            </div>
        {:else}
            <p class="hint">{t("followNoSuggestion")}</p>
        {/if}
    </div>

    <label>
        {t("followTestPhrase")}
        <input class="edit" bind:value={testPhrase} placeholder="Amazing grace how sweet the sound" />
    </label>
    <MaterialButton on:click={() => simulateFollowPhrase(testPhrase)}>{t("followTestMatch")}</MaterialButton>
</div>

<style>
    .panel {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 8px;
        overflow: auto;
        height: 100%;
        background: var(--primary-darker);
    }
    .header,
    .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
    }
    .row {
        justify-content: flex-start;
        flex-wrap: wrap;
    }
    label {
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 0.85em;
    }
    select,
    input {
        width: 100%;
        padding: 6px 8px;
        background: var(--primary);
        color: var(--text);
        border: 1px solid var(--primary-lighter);
    }
    .status {
        text-transform: capitalize;
        font-size: 0.8em;
        padding: 2px 8px;
        border-radius: 10px;
        background: var(--primary);
    }
    .status.listening {
        color: #7dffa3;
    }
    .status.error {
        color: #ff8d8d;
    }
    .card {
        background: var(--primary);
        padding: 8px;
        border-radius: 4px;
    }
    .card span {
        font-size: 0.75em;
        opacity: 0.7;
        text-transform: uppercase;
    }
    .panel > * {
        flex-shrink: 0;
    }
    .hint,
    .warn,
    .error,
    .card p {
        margin: 4px 0 0;
        font-size: 0.9em;
        white-space: normal;
        overflow: visible;
        text-overflow: unset;
    }
    .hint {
        opacity: 0.7;
    }
    .warn,
    .error {
        color: #ffb4b4;
    }
</style>
