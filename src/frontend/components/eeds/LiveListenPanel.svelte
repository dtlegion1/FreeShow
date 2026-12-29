<script lang="ts">
    import { onDestroy, onMount } from "svelte"
    import { loadAgendaIntoProject } from "../../eeds/agendaBridge"
    import { approveSuggestion, connectLiveListen, disconnectLiveListen, dismissSuggestion, getEedsBaseUrl, liveAgendas, liveListenError, liveListenMode, liveListenStatus, liveSuggestions, liveTranscripts, loadAgendas, refreshLiveState, restoreLiveListenSettings, setEedsBaseUrl, setLiveListenMode, teardownLiveListen } from "../../eeds/liveListen"
    import { EEDS_TAILSCALE_URL } from "../../eeds/liveListenParse"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import MaterialToggleSwitch from "../inputs/MaterialToggleSwitch.svelte"

    let baseUrl = getEedsBaseUrl()
    let loadingAgendas = false

    onMount(() => {
        restoreLiveListenSettings()
        baseUrl = getEedsBaseUrl()
    })

    onDestroy(() => {
        teardownLiveListen()
    })

    async function connect() {
        setEedsBaseUrl(baseUrl)
        await connectLiveListen()
        await loadAgendas()
    }

    async function refreshAgendas() {
        loadingAgendas = true
        await loadAgendas()
        loadingAgendas = false
    }
</script>

<div class="panel" data-testid="eeds-live-listen">
    <div class="header">
        <strong>EEDS Live Listen</strong>
        <span class="status {$liveListenStatus}">{$liveListenStatus}</span>
    </div>

    <label>
        Server URL
        <input class="edit" bind:value={baseUrl} placeholder="http://192.168.1.148:8095" />
    </label>
    <div class="row">
        <MaterialButton on:click={() => (baseUrl = "http://192.168.1.148:8095")}>LAN</MaterialButton>
        <MaterialButton on:click={() => (baseUrl = EEDS_TAILSCALE_URL)}>Tailscale</MaterialButton>
    </div>

    <div class="row">
        {#if $liveListenStatus === "connected" || $liveListenStatus === "connecting"}
            <MaterialButton on:click={disconnectLiveListen}>Disconnect</MaterialButton>
            <MaterialButton on:click={refreshLiveState}>Refresh</MaterialButton>
        {:else}
            <MaterialButton dark on:click={connect}>Connect</MaterialButton>
        {/if}
    </div>

    {#if $liveListenError}
        <p class="error">{$liveListenError}</p>
    {/if}

    <MaterialToggleSwitch label={$liveListenMode === "auto" ? "Auto-Present" : "Manual Override (Suggest)"} checked={$liveListenMode === "auto"} defaultValue={false} on:change={(e) => setLiveListenMode(e.detail ? "auto" : "suggest")} />
    <p class="hint">{$liveListenMode === "auto" ? "Detected verses are projected immediately." : "Detected verses wait for Approve before they go live."}</p>

    <div class="transcripts">
        <div>
            <span>English</span>
            <p>{$liveTranscripts.en || "Waiting for transcript..."}</p>
        </div>
        <div>
            <span>French</span>
            <p>{$liveTranscripts.fr || "En attente de transcription..."}</p>
        </div>
        <div>
            <span>Haitian Creole</span>
            <p>{$liveTranscripts.ht || "Ap tann transkripsyon..."}</p>
        </div>
    </div>

    <div class="queue">
        <div class="header">
            <strong>Detected verses</strong>
        </div>
        {#if !$liveSuggestions.length}
            <p class="hint">No verse suggestions yet.</p>
        {/if}
        {#each $liveSuggestions as suggestion (suggestion.id)}
            <div class="suggestion">
                <div>
                    <strong>{suggestion.reference}</strong>
                    {#if suggestion.text}<p>{suggestion.text}</p>{/if}
                </div>
                <div class="row">
                    <MaterialButton dark on:click={() => approveSuggestion(suggestion)}>Approve</MaterialButton>
                    <MaterialButton on:click={() => dismissSuggestion(suggestion)}>Dismiss</MaterialButton>
                </div>
            </div>
        {/each}
    </div>

    <div class="agendas">
        <div class="header">
            <strong>Daily agendas</strong>
            <MaterialButton on:click={refreshAgendas} disabled={loadingAgendas}>{loadingAgendas ? "Loading..." : "Reload"}</MaterialButton>
        </div>
        {#if !$liveAgendas.length}
            <p class="hint">Connect to load saved service agendas from Slack song lists.</p>
        {/if}
        {#each $liveAgendas as agenda (agenda.id)}
            <div class="suggestion">
                <div>
                    <strong>{agenda.name}</strong>
                    <p>{agenda.date} · {agenda.items.length} items</p>
                </div>
                <MaterialButton dark on:click={() => loadAgendaIntoProject(agenda)}>Load into Agenda</MaterialButton>
            </div>
        {/each}
    </div>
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
        opacity: 0.9;
    }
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
    .status.connected {
        color: #7dffa3;
    }
    .status.error {
        color: #ff8d8d;
    }
    .transcripts {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .transcripts div,
    .suggestion {
        background: var(--primary);
        padding: 8px;
        border-radius: 4px;
    }
    .transcripts span {
        font-size: 0.75em;
        opacity: 0.7;
        text-transform: uppercase;
    }
    .transcripts p,
    .suggestion p,
    .hint,
    .error {
        margin: 4px 0 0;
        font-size: 0.9em;
    }
    .hint {
        opacity: 0.7;
    }
    .error {
        color: #ff8d8d;
    }
    .suggestion {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 6px;
    }
</style>
