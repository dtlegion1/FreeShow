import { get } from "svelte/store"
import { uid } from "uid"
import type { ProjectShowRef } from "../../types/Projects"
import { generateScriptureShowFromReference } from "../components/drawer/bible/scripture"
import { history } from "../components/helpers/history"
import { setShow } from "../components/helpers/setShow"
import { openProject } from "../components/show/project"
import { activeProject, folders, shows } from "../stores"
import { newToast } from "../utils/common"
import type { LiveAgenda, LiveAgendaItem } from "./liveListenParse"

export async function loadAgendaIntoProject(agenda: LiveAgenda) {
    const projectId = uid()
    const parent = get(folders).default ? "default" : "/"
    const items: ProjectShowRef[] = []

    for (const item of agenda.items) {
        const projectItem = await agendaItemToProjectRef(item)
        if (projectItem) items.push(projectItem)
    }

    const project = {
        name: agenda.date ? `${agenda.name} (${agenda.date})` : agenda.name,
        parent,
        created: Date.now(),
        shows: items
    }

    history({ id: "UPDATE", newData: { data: project }, oldData: { id: projectId }, location: { page: "show", id: "project" } })
    activeProject.set(projectId)
    openProject(projectId, true)
    newToast(`Loaded agenda: ${project.name}`)
    return projectId
}

async function agendaItemToProjectRef(item: LiveAgendaItem): Promise<ProjectShowRef | null> {
    if (item.type === "section") {
        return { id: uid(), type: "section", name: item.title || "Section" }
    }

    if (item.type === "scripture" && (item.reference || item.title)) {
        const scriptureShow = await generateScriptureShowFromReference(item.reference || item.title)
        if (scriptureShow?.slides) {
            const showId = uid()
            await setShow(showId, scriptureShow)
            return { id: showId, type: "show" }
        }
        return { id: uid(), type: "section", name: item.reference || item.title }
    }

    const match = findSong(item)
    if (match) return { id: match, type: "show" }

    return { id: uid(), type: "show_placeholder", name: item.number ? `#${item.number} ${item.title}`.trim() : item.title || "Missing song" }
}

function findSong(item: LiveAgendaItem) {
    const allShows = Object.entries(get(shows) || {})
    const number = (item.number || "").replace(/^#/, "").trim()
    const title = normalize(item.title)
    const songbook = normalize(item.songbook)

    if (number) {
        const numbered = allShows.find(([, show]) => String(show.quickAccess?.number || "").replace(/^#/, "") === number)
        if (numbered) {
            if (!songbook) return numbered[0]
            const inBook = allShows.find(([, show]) => String(show.quickAccess?.number || "").replace(/^#/, "") === number && normalize(show.name).includes(songbook))
            return (inBook || numbered)[0]
        }
    }

    if (title) {
        const titled = allShows.find(([, show]) => normalize(show.name).includes(title) || title.includes(normalize(show.name)))
        if (titled) return titled[0]
    }

    return ""
}

function normalize(value: string) {
    return String(value || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
}
