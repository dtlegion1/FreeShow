<script lang="ts">
    import { uid } from "uid"
    import { Main } from "../../../types/IPC/Main"
    import { sendMain } from "../../IPC/main"
    import { activePopup, activeProject, categories, drawerTabsData, projects, projectView, shows, sortedShowsList } from "../../stores"
    import { save } from "../../utils/save"
    import { showSearch } from "../../utils/search"
    import Scripture from "../drawer/bible/Scripture.svelte"
    import { clone, keysToID } from "../helpers/array"
    import { history } from "../helpers/history"
    import Icon from "../helpers/Icon.svelte"
    import ShowButton from "../inputs/ShowButton.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import Projects from "../show/Projects.svelte"
    import SelectElem from "../system/SelectElem.svelte"

    let libraryTab: "shows" | "scripture" = "shows"
    let searchValue = ""
    let expanded: { [key: string]: boolean } = {}
    let split = 46
    let resizing = false

    $: query = searchValue.trim()
    $: searching = query.length > 0
    $: searchedShows = searching ? showSearch(query.replace(/^#/, ""), $sortedShowsList) : $sortedShowsList
    $: books = keysToID($categories)
        .filter((category) => !category.isArchive)
        .map((category) => {
            const songs = searchedShows.filter((show) => show.category === category.id)
            return { ...category, songs, count: searching ? songs.length : Object.values($shows).filter((show) => show.category === category.id).length }
        })
        .filter((category) => !searching || category.songs.length)
        .sort((a, b) => a.name.localeCompare(b.name))
    $: unlabeled = searchedShows.filter((show) => !show.category || !$categories[show.category])
    $: scriptureId = $drawerTabsData.scripture?.activeSubTab || null

    function toggleBook(id: string) {
        expanded = { ...expanded, [id]: !expanded[id] }
    }

    function openProjectDialog() {
        sendMain(Main.IMPORT, { channel: "freeshow_project", format: { name: "Project", extensions: ["project", "shows", "json", "zip"] } })
    }

    function addProject() {
        history({ id: "UPDATE", newData: { replace: { parent: "/" } }, location: { page: "show", id: "project" } })
        projectView.set(false)
    }

    function duplicateProject() {
        if (!$activeProject || !$projects[$activeProject]) return
        const project = clone($projects[$activeProject])
        history({ id: "UPDATE", newData: { data: project, replace: { name: project.name + " 2" } }, oldData: { id: uid() }, location: { page: "show", id: "project" } })
    }

    function clearAgenda() {
        if (!$activeProject) return
        history({ id: "UPDATE", newData: { key: "shows", data: [] }, oldData: { id: $activeProject }, location: { page: "show", id: "project_ref" } })
    }

    function startResize(e: MouseEvent) {
        resizing = true
        e.preventDefault()
    }
    function onMove(e: MouseEvent) {
        if (!resizing) return
        const rect = (document.querySelector(".hybrid-sidebar") as HTMLElement)?.getBoundingClientRect()
        if (!rect) return
        split = Math.min(75, Math.max(22, ((e.clientY - rect.top) / rect.height) * 100))
    }
    function stopResize() {
        resizing = false
    }
</script>

<svelte:window on:mousemove={onMove} on:mouseup={stopResize} />

<div class="hybrid-sidebar" data-testid="eeds-sidebar">
    <div class="agenda" style="height: {split}%;">
        <div class="agenda-head">
            <div class="title">
                <Icon id="project" white />
                <span>{$activeProject ? "Agenda" : "Empty agenda"}</span>
            </div>
            <div class="actions">
                <MaterialButton title="Open" on:click={openProjectDialog}><Icon id="folder" white /><span>Open</span></MaterialButton>
                <MaterialButton title="Add" on:click={addProject}><Icon id="add" white /><span>Add</span></MaterialButton>
                <MaterialButton title="Save" on:click={() => save()}><Icon id="save" white /><span>Save</span></MaterialButton>
                <MaterialButton title="Duplicate" on:click={duplicateProject}><Icon id="copy" white /><span>Duplicate</span></MaterialButton>
                <MaterialButton title="Clear" on:click={clearAgenda}><Icon id="delete" white /><span>Clear</span></MaterialButton>
                <MaterialButton title="Projects" on:click={() => projectView.set(true)}>List</MaterialButton>
            </div>
        </div>
        <div class="agenda-body">
            <Projects />
        </div>
    </div>

    <div class="divider" on:mousedown={startResize} role="separator"></div>

    <div class="library">
        <div class="tabs">
            <MaterialButton isActive={libraryTab === "shows"} on:click={() => (libraryTab = "shows")}>Songbooks</MaterialButton>
            <MaterialButton isActive={libraryTab === "scripture"} on:click={() => (libraryTab = "scripture")}>Bibles</MaterialButton>
            <MaterialButton title={libraryTab === "shows" ? "Import VideoPsalm songbook (.vpc / .zip)" : "Import Bible"} on:click={() => (libraryTab === "shows" ? sendMain(Main.IMPORT, { channel: "videopsalm", format: { name: "VideoPsalm", extensions: ["vpc", "zip", "json"] } }) : activePopup.set("import_scripture"))}>
                <Icon id="add" white />
                Add
            </MaterialButton>
        </div>

        {#if libraryTab === "shows"}
            <div class="search">
                <Icon id="search" white />
                <input class="edit" bind:value={searchValue} placeholder="Keywords (title then lyrics) or number to search" />
                {#if searchValue}
                    <button class="clear-search" on:click={() => (searchValue = "")}>×</button>
                {/if}
            </div>
            <div class="tree">
                {#each books as book (book.id)}
                    <button class="book" on:click={() => toggleBook(book.id)}>
                        <span class="caret">{expanded[book.id] || searching ? "▾" : "▸"}</span>
                        <Icon id="folder" white />
                        <span>{book.name} ({book.count} {book.count === 1 ? "song" : "songs"})</span>
                    </button>
                    {#if expanded[book.id] || searching}
                        {#each book.songs as show (show.id)}
                            <SelectElem id="show_drawer" data={{ id: show.id }} draggable>
                                <ShowButton id={show.id} {show} class="#drawer_show_button" />
                            </SelectElem>
                        {/each}
                    {/if}
                {/each}
                {#if unlabeled.length}
                    <button class="book" on:click={() => toggleBook("unlabeled")}>
                        <span class="caret">{expanded.unlabeled || searching ? "▾" : "▸"}</span>
                        <Icon id="folder" white />
                        <span>Unlabeled ({unlabeled.length} songs)</span>
                    </button>
                    {#if expanded.unlabeled || searching}
                        {#each unlabeled as show (show.id)}
                            <SelectElem id="show_drawer" data={{ id: show.id }} draggable>
                                <ShowButton id={show.id} {show} class="#drawer_show_button" />
                            </SelectElem>
                        {/each}
                    {/if}
                {/if}
            </div>
        {:else}
            <div class="bibles">
                <Scripture active={scriptureId} bind:searchValue />
            </div>
        {/if}
    </div>
</div>

<style>
    .hybrid-sidebar {
        display: flex;
        flex-direction: column;
        height: 100%;
        background: #2b2d31;
        color: #eee;
        min-width: 280px;
    }
    .agenda,
    .library,
    .agenda-body,
    .tree,
    .bibles {
        display: flex;
        flex-direction: column;
        min-height: 0;
        overflow: hidden;
    }
    .agenda-body,
    .tree,
    .bibles {
        flex: 1;
        overflow: auto;
    }
    .agenda-head,
    .tabs,
    .search,
    .actions,
    .title {
        display: flex;
        align-items: center;
        gap: 4px;
    }
    .agenda-head {
        justify-content: space-between;
        padding: 6px;
        background: #24262a;
        border-bottom: 1px solid #3a3d44;
        flex-wrap: wrap;
    }
    .actions :global(button) {
        padding: 4px 6px !important;
        font-size: 0.75em;
        gap: 4px;
    }
    .divider {
        height: 7px;
        cursor: ns-resize;
        background: #1c1d21;
        border-top: 1px solid #3a3d44;
        border-bottom: 1px solid #3a3d44;
    }
    .tabs {
        padding: 6px;
        background: #24262a;
    }
    .search {
        margin: 6px;
        padding: 4px 8px;
        background: #1f2125;
        border: 1px solid #3a3d44;
    }
    .search input {
        flex: 1;
        background: transparent;
        border: none;
        color: inherit;
        outline: none;
    }
    .clear-search {
        background: none;
        border: none;
        color: inherit;
        cursor: pointer;
    }
    .book {
        display: flex;
        align-items: center;
        gap: 6px;
        width: 100%;
        padding: 6px 8px;
        background: transparent;
        color: inherit;
        border: none;
        text-align: left;
        cursor: pointer;
    }
    .book:hover {
        background: #35383f;
    }
    .caret {
        width: 12px;
        opacity: 0.7;
    }
</style>
