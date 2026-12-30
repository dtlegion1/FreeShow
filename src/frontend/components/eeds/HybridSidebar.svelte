<script lang="ts">
    import { uid } from "uid"
    import { Main } from "../../../types/IPC/Main"
    import { sendMain } from "../../IPC/main"
    import { activePopup, activeProject, categories, drawerTabsData, language, projects, projectView, scriptures, shows, sortedShowsList, textCache } from "../../stores"
    import { addShowToService, applyBilingualBible, EEDS_BILINGUAL_COLLECTION_ID, sendBibleLive, sendShowLive } from "../../eeds/actions"
    import { eedsText } from "../../eeds/i18n"
    import { expandBibleReference, looksLikeBibleReference } from "../../eeds/bibleLookup"
    import { searchSongs } from "../../eeds/songSearch"
    import { save } from "../../utils/save"
    import Media from "../drawer/media/Media.svelte"
    import CamerasPanel from "./CamerasPanel.svelte"
    import Scripture from "../drawer/bible/Scripture.svelte"
    import { clone, keysToID } from "../helpers/array"
    import { history } from "../helpers/history"
    import Icon from "../helpers/Icon.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import Projects from "../show/Projects.svelte"
    import SelectElem from "../system/SelectElem.svelte"
    import ShowButton from "../inputs/ShowButton.svelte"

    let libraryTab: "shows" | "scripture" | "media" | "cameras" = "shows"
    let searchValue = ""
    let bibleQuery = ""
    let scriptureSearch = ""
    let songbookId = ""
    let secondBibleId = ""
    let bibleError = ""
    let expanded: { [key: string]: boolean } = {}
    let split = 42
    let resizing = false

    $: t = (key: string) => eedsText(key, $language)
    $: query = searchValue.trim()
    $: searching = query.length > 0
    $: searchedShows = searchSongs($sortedShowsList, query, $textCache, songbookId)
    $: books = keysToID($categories)
        .filter((category) => !category.isArchive)
        .map((category) => {
            const songs = searchedShows.filter((show) => show.category === category.id)
            return { ...category, songs, count: searching || songbookId ? songs.length : Object.values($shows).filter((show) => show.category === category.id).length }
        })
        .filter((category) => (!searching && !songbookId) || category.songs.length)
        .filter((category) => !songbookId || category.id === songbookId)
        .sort((a, b) => a.name.localeCompare(b.name))
    $: unlabeled = searchedShows.filter((show) => !show.category || !$categories[show.category])
    $: scriptureId = $drawerTabsData.scripture?.activeSubTab || Object.keys($scriptures)[0] || null
    $: bibleList = keysToID($scriptures).filter((bible) => !bible.collection)
    $: mediaTab = $drawerTabsData.media?.activeSubTab || null
    $: primaryBibleId = (scriptureId && $scriptures[scriptureId]?.collection?.versions?.[0]) || scriptureId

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

    $: scriptureSearch = looksLikeBibleReference(bibleQuery) ? expandBibleReference(bibleQuery)[1] || bibleQuery : bibleQuery

    async function lookupBible() {
        bibleError = ""
        if (!bibleQuery.trim()) return
        applyBilingualBible(primaryBibleId || "", secondBibleId)
        const lookupId = secondBibleId ? EEDS_BILINGUAL_COLLECTION_ID : primaryBibleId || ""
        const ok = await sendBibleLive(bibleQuery, lookupId)
        if (!ok) bibleError = bibleQuery
    }
</script>

<svelte:window on:mousemove={onMove} on:mouseup={stopResize} />

<div class="hybrid-sidebar" data-testid="eeds-sidebar">
    <div class="agenda" style="height: {split}%;">
        <div class="agenda-head">
            <div class="title">
                <Icon id="project" white />
                <span>{$activeProject ? t("agenda") : t("emptyAgenda")}</span>
            </div>
            <div class="actions">
                <MaterialButton title={t("open")} on:click={openProjectDialog}><Icon id="folder" white /><span>{t("open")}</span></MaterialButton>
                <MaterialButton title={t("add")} on:click={addProject}><Icon id="add" white /><span>{t("add")}</span></MaterialButton>
                <MaterialButton title={t("save")} on:click={() => save()}><Icon id="save" white /><span>{t("save")}</span></MaterialButton>
                <MaterialButton title={t("duplicate")} on:click={duplicateProject}><Icon id="copy" white /><span>{t("duplicate")}</span></MaterialButton>
                <MaterialButton title={t("clearService")} on:click={clearAgenda}><Icon id="delete" white /><span>{t("clearService")}</span></MaterialButton>
                <MaterialButton title={t("list")} on:click={() => projectView.set(true)}>{t("list")}</MaterialButton>
            </div>
        </div>
        <div class="agenda-body">
            <Projects />
        </div>
    </div>

    <div class="divider" on:mousedown={startResize} role="separator"></div>

    <div class="library">
        <div class="tabs">
            <MaterialButton isActive={libraryTab === "shows"} on:click={() => (libraryTab = "shows")}>{t("songs")}</MaterialButton>
            <MaterialButton isActive={libraryTab === "scripture"} on:click={() => (libraryTab = "scripture")}>{t("bibles")}</MaterialButton>
            <MaterialButton isActive={libraryTab === "media"} on:click={() => (libraryTab = "media")}>{t("media")}</MaterialButton>
            <MaterialButton isActive={libraryTab === "cameras"} on:click={() => (libraryTab = "cameras")}>{t("cameras")}</MaterialButton>
            <MaterialButton title={libraryTab === "shows" ? t("importSongs") : libraryTab === "scripture" ? t("importBible") : t("media")} on:click={() => (libraryTab === "shows" ? sendMain(Main.IMPORT, { channel: "videopsalm", format: { name: "VideoPsalm", extensions: ["vpc", "zip", "json"] } }) : libraryTab === "scripture" ? activePopup.set("import_scripture") : null)}>
                <Icon id="add" white />
            </MaterialButton>
        </div>

        {#if libraryTab === "shows"}
            <div class="search">
                <Icon id="search" white />
                <input class="edit" data-testid="eeds-song-search" bind:value={searchValue} placeholder={t("songSearch")} />
                {#if searchValue}
                    <button class="clear-search" on:click={() => (searchValue = "")}>×</button>
                {/if}
            </div>
            <div class="filter">
                <select bind:value={songbookId} data-testid="eeds-songbook-filter">
                    <option value="">{t("allSongbooks")}</option>
                    {#each keysToID($categories).filter((category) => !category.isArchive) as book}
                        <option value={book.id}>{book.name}</option>
                    {/each}
                </select>
            </div>
            <div class="tree">
                {#each books as book (book.id)}
                    <button class="book" on:click={() => toggleBook(book.id)}>
                        <span class="caret">{expanded[book.id] || searching || songbookId ? "▾" : "▸"}</span>
                        <Icon id="folder" white />
                        <span>{book.name} ({book.count})</span>
                    </button>
                    {#if expanded[book.id] || searching || songbookId}
                        {#each book.songs as show (show.id)}
                            <div class="song-row">
                                <SelectElem id="show_drawer" data={{ id: show.id }} draggable>
                                    <ShowButton id={show.id} {show} class="#drawer_show_button" />
                                </SelectElem>
                                <button class="mini" title={t("addToService")} on:click={() => addShowToService(show.id)}>{t("addToService")}</button>
                                <button class="mini live" title={t("sendLive")} on:click={() => sendShowLive(show.id)}>{t("sendLive")}</button>
                            </div>
                        {/each}
                    {/if}
                {/each}
                {#if unlabeled.length && !songbookId}
                    <button class="book" on:click={() => toggleBook("unlabeled")}>
                        <span class="caret">{expanded.unlabeled || searching ? "▾" : "▸"}</span>
                        <Icon id="folder" white />
                        <span>Unlabeled ({unlabeled.length})</span>
                    </button>
                    {#if expanded.unlabeled || searching}
                        {#each unlabeled as show (show.id)}
                            <div class="song-row">
                                <SelectElem id="show_drawer" data={{ id: show.id }} draggable>
                                    <ShowButton id={show.id} {show} class="#drawer_show_button" />
                                </SelectElem>
                                <button class="mini" title={t("addToService")} on:click={() => addShowToService(show.id)}>{t("addToService")}</button>
                                <button class="mini live" title={t("sendLive")} on:click={() => sendShowLive(show.id)}>{t("sendLive")}</button>
                            </div>
                        {/each}
                    {/if}
                {/if}
            </div>
        {:else if libraryTab === "scripture"}
            <div class="search">
                <Icon id="scripture" white />
                <input
                    class="edit"
                    data-testid="eeds-bible-lookup"
                    bind:value={bibleQuery}
                    placeholder={t("bibleLookup")}
                    on:keydown={(e) => {
                        if (e.key === "Enter") lookupBible()
                    }}
                />
                <button class="mini live" on:click={() => lookupBible()}>{t("sendLive")}</button>
            </div>
            {#if bibleList.length > 1}
                <div class="filter">
                    <label>
                        {t("secondBible")}
                        <select bind:value={secondBibleId} on:change={() => applyBilingualBible(primaryBibleId || "", secondBibleId)}>
                            <option value="">{t("none")}</option>
                            {#each bibleList as bible}
                                <option value={bible.id}>{bible.customName || bible.name}</option>
                            {/each}
                        </select>
                    </label>
                </div>
            {/if}
            {#if bibleError}
                <div class="error">{bibleError}</div>
            {/if}
            <div class="bibles">
                <Scripture active={scriptureId} bind:searchValue={scriptureSearch} />
            </div>
        {:else if libraryTab === "cameras"}
            <div class="media">
                <CamerasPanel />
            </div>
        {:else}
            <div class="media">
                <Media active={mediaTab} searchValue="" />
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
    .bibles,
    .media {
        display: flex;
        flex-direction: column;
        min-height: 0;
        overflow: hidden;
    }
    .agenda-body,
    .tree,
    .bibles,
    .media {
        flex: 1;
        overflow: auto;
    }
    .agenda-head,
    .tabs,
    .search,
    .actions,
    .title,
    .song-row,
    .filter {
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
    .tabs,
    .filter {
        padding: 6px;
        background: #24262a;
    }
    .filter select {
        width: 100%;
        background: #1f2125;
        color: inherit;
        border: 1px solid #3a3d44;
        padding: 4px;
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
    .clear-search,
    .mini {
        background: none;
        border: none;
        color: inherit;
        cursor: pointer;
    }
    .mini {
        font-size: 0.7em;
        padding: 2px 6px;
        background: #35383f;
        border-radius: 3px;
    }
    .mini.live {
        background: #8b1e3f;
    }
    .song-row {
        padding-inline-end: 6px;
    }
    .song-row :global(.button) {
        flex: 1;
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
        text-align: start;
        cursor: pointer;
    }
    .book:hover {
        background: #35383f;
    }
    .caret {
        width: 12px;
        opacity: 0.7;
    }
    .error {
        padding: 4px 8px;
        color: #ffb4b4;
        font-size: 0.8em;
    }
</style>
