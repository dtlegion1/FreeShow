<script lang="ts">
    import { clearAudio } from "../../audio/audioFading"
    import { outLocked } from "../../stores"
    import { clearAll, clearBackground, clearOverlays, clearSlide } from "../output/clear"
    import Icon from "../helpers/Icon.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"

    function clearAnnouncements() {
        clearOverlays()
    }
</script>

<div class="strip">
    <MaterialButton disabled={$outLocked} title="Clear All" on:click={() => clearAll(true)} red>
        <Icon id="clear" size={1.1} white />
        <span>All</span>
    </MaterialButton>
    <MaterialButton disabled={$outLocked} title="Clear Audio" on:click={() => clearAudio("", { clearPlaylist: true, clearMicrophones: true, commonClear: true })} red>
        <Icon id="audio" size={1.1} white />
        <span>Audio</span>
    </MaterialButton>
    <MaterialButton disabled={$outLocked} title="Clear Props" on:click={() => clearOverlays()} red>
        <Icon id="overlays" size={1.1} white />
        <span>Props</span>
    </MaterialButton>
    <MaterialButton disabled={$outLocked} title="Clear Announcements" on:click={clearAnnouncements} red>
        <Icon id="overlays" size={1.1} white />
        <span>Ann.</span>
    </MaterialButton>
    <MaterialButton disabled={$outLocked} title="Clear Slide" on:click={() => clearSlide()} red>
        <Icon id="slide" size={1.1} white />
        <span>Slide</span>
    </MaterialButton>
    <MaterialButton disabled={$outLocked} title="Clear Media" on:click={() => clearBackground()} red>
        <Icon id="image" size={1.1} white />
        <span>Media</span>
    </MaterialButton>
    <MaterialButton disabled={$outLocked} title="Clear Video Input" on:click={() => clearBackground()} red>
        <Icon id="camera" size={1.1} white />
        <span>Input</span>
    </MaterialButton>
</div>

<style>
    .strip {
        display: flex;
        flex-direction: column;
        width: 58px;
        background: #111;
        border-left: 1px solid #2a2a2a;
    }
    .strip :global(button) {
        flex: 1;
        min-height: 42px;
        border-radius: 0;
        flex-direction: column;
        gap: 2px;
        padding: 4px 2px !important;
        font-size: 0.65em;
    }
</style>
