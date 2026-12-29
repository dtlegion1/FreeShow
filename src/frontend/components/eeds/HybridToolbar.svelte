<script lang="ts">
    import { activePage, outputDisplay, outputs, quickSearchActive } from "../../stores"
    import { toggleOutputs } from "../helpers/output"
    import Icon from "../helpers/Icon.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"

    export let isWindows = false

    $: physicalOutputWindows = Object.values($outputs).filter((a) => a.enabled && !a.invisible)

    function go(page: any) {
        activePage.set(page)
    }
</script>

<div class="toolbar" class:drag={!isWindows} data-testid="eeds-toolbar">
    <div class="brand">EEDS FreeShow</div>
    <div class="group">
        <MaterialButton title="Search" on:click={() => quickSearchActive.set(true)}>
            <Icon id="search" white />
            <span>Search</span>
        </MaterialButton>
        <MaterialButton title="Text" on:click={() => go("edit")}>
            <Icon id="text" white />
            <span>Text</span>
        </MaterialButton>
        <MaterialButton title="Theme" on:click={() => go("edit")}>
            <Icon id="theme" white />
            <span>Theme</span>
        </MaterialButton>
        <MaterialButton title="Show" isActive={$activePage === "show"} on:click={() => go("show")}>
            <Icon id="slide" white />
            <span>Show</span>
        </MaterialButton>
        <MaterialButton title="Edit" isActive={$activePage === "edit"} on:click={() => go("edit")}>
            <Icon id="edit" white />
            <span>Edit</span>
        </MaterialButton>
        <MaterialButton title="Reflow" on:click={() => go("edit")}>
            <Icon id="slide" white />
            <span>Reflow</span>
        </MaterialButton>
        <MaterialButton title="Bible" on:click={() => go("show")}>
            <Icon id="scripture" white />
            <span>Bible</span>
        </MaterialButton>
        <MaterialButton title="Media" on:click={() => go("show")}>
            <Icon id="media" white />
            <span>Media</span>
        </MaterialButton>
        <MaterialButton title="Draw" isActive={$activePage === "draw"} on:click={() => go("draw")}>
            <Icon id="draw" white />
            <span>Draw</span>
        </MaterialButton>
    </div>
    <div class="group right">
        <span class="pill" class:on={$outputDisplay}>Audience</span>
        <MaterialButton title="Stage" isActive={$activePage === "stage"} on:click={() => go("stage")}>
            <Icon id="stage" white />
            <span>Stage</span>
        </MaterialButton>
        <MaterialButton title="Live" red={$outputDisplay} disabled={!physicalOutputWindows.length} on:click={() => toggleOutputs(null)}>
            <Icon id="outputs" white />
            <span>{$outputDisplay ? "Live" : "Go Live"}</span>
        </MaterialButton>
        <MaterialButton title="Settings" isActive={$activePage === "settings"} on:click={() => go("settings")}>
            <Icon id="settings" white />
        </MaterialButton>
    </div>
</div>

<style>
    .toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        min-height: 52px;
        padding: 0 10px;
        background: #1b1b1d;
        border-bottom: 1px solid #2c2c30;
        color: #f2f2f2;
    }
    .toolbar.drag {
        -webkit-app-region: drag;
    }
    .toolbar.drag :global(button) {
        -webkit-app-region: no-drag;
    }
    .brand {
        font-weight: 700;
        letter-spacing: 0.04em;
        min-width: 140px;
    }
    .group {
        display: flex;
        align-items: center;
        gap: 2px;
        flex: 1;
        justify-content: center;
    }
    .group.right {
        justify-content: flex-end;
        flex: 0 0 auto;
    }
    .toolbar :global(button) {
        flex-direction: column;
        min-width: 58px;
        padding: 4px 8px !important;
        border-radius: 4px;
        font-size: 0.72em;
        gap: 2px;
    }
    .pill {
        font-size: 0.75em;
        padding: 4px 8px;
        border-radius: 10px;
        background: #2a2a2e;
        opacity: 0.7;
    }
    .pill.on {
        opacity: 1;
        background: #8b1e3f;
    }
</style>
