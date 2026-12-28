import { get } from "svelte/store"
import { uid } from "uid"
import { DEFAULT_ITEM_STYLE } from "../components/edit/scripts/itemHelpers"
import { setQuickAccessMetadata } from "../components/helpers/setShow"
import { checkName } from "../components/helpers/show"
import { translateText } from "../utils/language"
import { ShowObj } from "./../classes/Show"
import { activePopup, alertMessage, groups } from "./../stores"
import { createSongbookCategory, setTempShows } from "./importHelpers"
import { parseVideoPsalmSongbook, tagToGroup, type ParsedVideoPsalmSong } from "./videopsalmParser"

export function convertVideopsalm(data: any) {
    const files = Array.isArray(data) ? data : []
    const tempShows: any[] = []
    const importingText = translateText("popup.importing")

    const songbooks = files
        .map((file: any) => {
            const content = typeof file?.content === "string" ? file.content : ""
            const fallbackName = file?.name || "VideoPsalm"
            return parseVideoPsalmSongbook(content, fallbackName)
        })
        .filter(Boolean)

    if (!songbooks.length) {
        activePopup.set(null)
        return
    }

    const queue: { song: ParsedVideoPsalmSong; categoryId: string; album: string }[] = []
    songbooks.forEach((songbook) => {
        const categoryId = createSongbookCategory(songbook!.name)
        songbook!.songs.forEach((song) => queue.push({ song, categoryId, album: songbook!.name }))
    })

    if (!queue.length) {
        activePopup.set(null)
        return
    }

    let i = 0
    asyncLoop()

    function asyncLoop() {
        const { song, categoryId, album } = queue[i]
        const percentage: string = ((i / queue.length) * 100).toFixed()
        activePopup.set("alert")
        alertMessage.set(importingText + " " + String(i) + "/" + String(queue.length) + " (" + percentage + "%)" + "<br>" + song.title)

        const layoutID = uid()
        let show = new ShowObj(false, categoryId, layoutID)
        show.origin = "videopsalm"
        const showId = song.id || uid()
        const numberedTitle = song.number && !song.title.includes(song.number) ? `#${song.number} ${song.title}` : song.title
        show.name = checkName(numberedTitle || translateText("main.unnamed"), showId) || ""
        show.meta = {
            number: song.number || "",
            title: show.name,
            artist: album || "",
            author: song.author || "",
            composer: song.composer || "",
            copyright: song.copyright || "",
            CCLI: song.ccli || ""
        }
        if (show.meta.number) show.quickAccess = { number: show.meta.number }
        if (show.meta.CCLI) show = setQuickAccessMetadata(show, "CCLI", show.meta.CCLI)

        const { slides, layout, notes } = createSlides(song)
        show.slides = slides
        show.layouts = { [layoutID]: { name: translateText("example.default"), notes: notes || "", slides: layout } }

        tempShows.push({ id: showId, show })

        if (i < queue.length - 1) {
            i++
            requestAnimationFrame(asyncLoop)
        } else {
            setTempShows(tempShows)
        }
    }
}

function createSlides(song: ParsedVideoPsalmSong) {
    const slides: any = {}
    let layout: { id: string }[] = []
    const sequence = song.sequence
    const sequences: { [key: string]: string } = {}
    const unusedIds: string[] = []

    song.verses.forEach((verse, i) => {
        const id: string = uid()
        unusedIds.push(id)

        const sequenceKey = sequence[i] || verse.tag
        if (sequenceKey && !sequences[sequenceKey]) sequences[sequenceKey] = id
        if (verse.tag && !sequences[verse.tag]) sequences[verse.tag] = id
        layout.push({ id })

        const lines: any[] = []
        verse.text.split(/\n|<br\s*\/?>/i).forEach((text) => {
            const line: any = { align: "", text: [] }

            const chords: any[] = []
            let newText = ""
            text.split("]").forEach((t) => {
                let chordStart = t.indexOf("[")
                if (chordStart < 0) chordStart = t.length

                const chordText = t.slice(0, chordStart)
                newText += chordText

                const chord = t.slice(chordStart + 1)
                if (!chord) return
                if (chord.length > 5 || chord.includes("x")) newText += `[${chord}]`
                else {
                    const chordId = uid(5)
                    chords.push({ id: chordId, pos: newText.length, key: chord })
                }
            })

            newText = newText.trim()
            if (!newText.length) return

            if (chords.length) line.chords = chords
            line.text = [{ style: "", value: newText }]
            lines.push(line)
        })

        const items = [{ style: DEFAULT_ITEM_STYLE, lines }]
        const globalGroup = verse.group || tagToGroup(sequenceKey).group
        slides[id] = {
            group: "",
            color: null,
            settings: {},
            notes: "",
            items
        }
        if (get(groups)[globalGroup]) slides[id].globalGroup = globalGroup
    })

    let notes = ""
    if (sequence.length) {
        const arranged: { id: string }[] = []
        const used = new Set<string>()
        sequence.forEach((group) => {
            const match = sequences[group] || findSequenceMatch(group, song, slides, used)
            if (match && slides[match]) {
                arranged.push({ id: match })
                used.add(match)
            }
        })
        if (arranged.length) layout = arranged
        else if (sequence.length > 1) notes = sequence.join(", ")
    }

    return { slides, layout, notes }
}

function findSequenceMatch(group: string, song: ParsedVideoPsalmSong, slides: any, used: Set<string>) {
    const wanted = tagToGroup(group)
    const ids = Object.keys(slides)
    for (let i = 0; i < song.verses.length; i++) {
        const verse = song.verses[i]
        const id = ids[i]
        if (!id || used.has(id)) continue
        if (verse.tag && verse.tag.toUpperCase() === group.toUpperCase()) return id
        if (verse.group === wanted.group && (!wanted.key || verse.tag === wanted.key || verse.tag.replace(/[0-9]/g, "").toUpperCase() === group.replace(/[0-9]/g, "").toUpperCase())) return id
    }
    return ""
}
