<script lang="ts">
    import { createEventDispatcher, onMount } from "svelte"
    import { special } from "../../../stores"
    import { ensureNetworkCameraDefaults } from "../../../eeds/networkCameraStore"
    import { enabledNetworkCameras, readNetworkCameras } from "../../../eeds/networkCameras"
    import { findMatchingOut } from "../../helpers/output"
    import { outputs } from "../../../stores"
    import NetworkCamera from "../../output/NetworkCamera.svelte"
    import Card from "../Card.svelte"
    import SelectElem from "../../system/SelectElem.svelte"

    export let showPlayOnHover = true

    $: cameras = enabledNetworkCameras(readNetworkCameras($special))

    onMount(() => {
        ensureNetworkCameraDefaults()
    })

    const dispatch = createEventDispatcher()
    function click(event: any, camera: { id: string; name: string }) {
        dispatch("click", { event, camera })
    }
</script>

{#each cameras as camera (camera.id)}
    <Card outlineColor={findMatchingOut(camera.id, $outputs)} active={findMatchingOut(camera.id, $outputs) !== null} on:click={(e) => click(e, camera)} label={camera.name} icon="camera" white {showPlayOnHover} loaded={true}>
        <SelectElem id="network" data={{ id: camera.id, type: "network", name: camera.name }} draggable>
            <NetworkCamera id={camera.id} preview />
        </SelectElem>
    </Card>
{/each}
