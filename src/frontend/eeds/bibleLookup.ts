type BookNames = { en: string; fr: string; ht: string }

const BOOKS: { names: BookNames; aliases: string[] }[] = [
    { names: { en: "Genesis", fr: "Genèse", ht: "Jenèz" }, aliases: ["gen", "gn", "ge", "genese", "jenez"] },
    { names: { en: "Exodus", fr: "Exode", ht: "Egzòd" }, aliases: ["ex", "exo", "exode", "egzod"] },
    { names: { en: "Leviticus", fr: "Lévitique", ht: "Levitik" }, aliases: ["lev", "lv", "levitique", "levitik"] },
    { names: { en: "Numbers", fr: "Nombres", ht: "Resansman" }, aliases: ["num", "nb", "nombres", "resansman"] },
    { names: { en: "Deuteronomy", fr: "Deutéronome", ht: "Deteronòm" }, aliases: ["deut", "dt", "deu", "deuteronome", "deteronom"] },
    { names: { en: "Joshua", fr: "Josué", ht: "Jozye" }, aliases: ["josh", "jos", "josue", "jozye"] },
    { names: { en: "Judges", fr: "Juges", ht: "Jij" }, aliases: ["judg", "jg", "jdg", "juges", "jij"] },
    { names: { en: "Ruth", fr: "Ruth", ht: "Rit" }, aliases: ["ruth", "rit", "ru"] },
    { names: { en: "1 Samuel", fr: "1 Samuel", ht: "1 Samyèl" }, aliases: ["1sam", "1samuel", "1samyèl", "1samyel"] },
    { names: { en: "2 Samuel", fr: "2 Samuel", ht: "2 Samyèl" }, aliases: ["2sam", "2samuel", "2samyèl", "2samyel"] },
    { names: { en: "1 Kings", fr: "1 Rois", ht: "1 Wa" }, aliases: ["1kgs", "1kings", "1rois", "1wa"] },
    { names: { en: "2 Kings", fr: "2 Rois", ht: "2 Wa" }, aliases: ["2kgs", "2kings", "2rois", "2wa"] },
    { names: { en: "1 Chronicles", fr: "1 Chroniques", ht: "1 Kwonik" }, aliases: ["1chr", "1chroniques", "1kwonik"] },
    { names: { en: "2 Chronicles", fr: "2 Chroniques", ht: "2 Kwonik" }, aliases: ["2chr", "2chroniques", "2kwonik"] },
    { names: { en: "Ezra", fr: "Esdras", ht: "Esdras" }, aliases: ["ezra", "esdras", "ezr"] },
    { names: { en: "Nehemiah", fr: "Néhémie", ht: "Neyemi" }, aliases: ["neh", "nehemie", "neyemi"] },
    { names: { en: "Esther", fr: "Esther", ht: "Estè" }, aliases: ["esth", "esther", "este"] },
    { names: { en: "Job", fr: "Job", ht: "Jòb" }, aliases: ["job", "jb", "job"] },
    { names: { en: "Psalm", fr: "Psaumes", ht: "Sòm" }, aliases: ["ps", "psa", "psalm", "psalms", "psaumes", "som", "sòm"] },
    { names: { en: "Proverbs", fr: "Proverbes", ht: "Pwovèb" }, aliases: ["prov", "pr", "proverbes", "pwoveb"] },
    { names: { en: "Ecclesiastes", fr: "Ecclésiaste", ht: "Eklezyas" }, aliases: ["eccl", "ecc", "ecclesiaste", "eklezyas"] },
    { names: { en: "Song of Solomon", fr: "Cantique des cantiques", ht: "Chan Salomon" }, aliases: ["song", "cantique", "cant"] },
    { names: { en: "Isaiah", fr: "Ésaïe", ht: "Ezayi" }, aliases: ["isa", "is", "esaie", "ezayi"] },
    { names: { en: "Jeremiah", fr: "Jérémie", ht: "Jeremi" }, aliases: ["jer", "jeremie", "jeremi"] },
    { names: { en: "Lamentations", fr: "Lamentations", ht: "Lamentasyon" }, aliases: ["lam", "lamentations", "lamentasyon"] },
    { names: { en: "Ezekiel", fr: "Ézéchiel", ht: "Ezekyèl" }, aliases: ["ezek", "eze", "ezechiel", "ezekyel"] },
    { names: { en: "Daniel", fr: "Daniel", ht: "Danyèl" }, aliases: ["dan", "daniel", "danyel"] },
    { names: { en: "Hosea", fr: "Osée", ht: "Oze" }, aliases: ["hos", "osee", "oze"] },
    { names: { en: "Joel", fr: "Joël", ht: "Joèl" }, aliases: ["joel", "jl"] },
    { names: { en: "Amos", fr: "Amos", ht: "Amòs" }, aliases: ["amos", "am"] },
    { names: { en: "Obadiah", fr: "Abdias", ht: "Abdyas" }, aliases: ["obad", "ob", "abdias", "abdyas"] },
    { names: { en: "Jonah", fr: "Jonas", ht: "Jonas" }, aliases: ["jonah", "jonas", "jon"] },
    { names: { en: "Micah", fr: "Michée", ht: "Miche" }, aliases: ["mic", "michee", "miche"] },
    { names: { en: "Nahum", fr: "Nahum", ht: "Nawoum" }, aliases: ["nah", "nahum", "nawoum"] },
    { names: { en: "Habakkuk", fr: "Habacuc", ht: "Abakouk" }, aliases: ["hab", "habacuc", "abakouk"] },
    { names: { en: "Zephaniah", fr: "Sophonie", ht: "Sofoni" }, aliases: ["zeph", "sophonie", "sofoni"] },
    { names: { en: "Haggai", fr: "Aggée", ht: "Aje" }, aliases: ["hag", "aggee", "aje"] },
    { names: { en: "Zechariah", fr: "Zacharie", ht: "Zakari" }, aliases: ["zech", "zacharie", "zakari"] },
    { names: { en: "Malachi", fr: "Malachie", ht: "Malachi" }, aliases: ["mal", "malachie", "malachi"] },
    { names: { en: "Matthew", fr: "Matthieu", ht: "Matye" }, aliases: ["matt", "mt", "matthieu", "matye"] },
    { names: { en: "Mark", fr: "Marc", ht: "Mak" }, aliases: ["mark", "mk", "mr", "marc", "mak"] },
    { names: { en: "Luke", fr: "Luc", ht: "Lik" }, aliases: ["luke", "lk", "luc", "lik"] },
    { names: { en: "John", fr: "Jean", ht: "Jan" }, aliases: ["john", "jn", "jhn", "jean", "jan"] },
    { names: { en: "Acts", fr: "Actes", ht: "Travay" }, aliases: ["acts", "ac", "actes", "travay"] },
    { names: { en: "Romans", fr: "Romains", ht: "Women" }, aliases: ["rom", "rm", "romains", "women"] },
    { names: { en: "1 Corinthians", fr: "1 Corinthiens", ht: "1 Korentyen" }, aliases: ["1cor", "1corinthians", "1corinthiens", "1korentyen"] },
    { names: { en: "2 Corinthians", fr: "2 Corinthiens", ht: "2 Korentyen" }, aliases: ["2cor", "2corinthians", "2corinthiens", "2korentyen"] },
    { names: { en: "Galatians", fr: "Galates", ht: "Galat" }, aliases: ["gal", "galates", "galat"] },
    { names: { en: "Ephesians", fr: "Éphésiens", ht: "Efezyen" }, aliases: ["eph", "ephesiens", "efezyen"] },
    { names: { en: "Philippians", fr: "Philippiens", ht: "Filipyen" }, aliases: ["phil", "philippiens", "filipyen"] },
    { names: { en: "Colossians", fr: "Colossiens", ht: "Kolosyen" }, aliases: ["col", "colossiens", "kolosyen"] },
    { names: { en: "1 Thessalonians", fr: "1 Thessaloniciens", ht: "1 Tesalonisyen" }, aliases: ["1thess", "1thessaloniciens", "1tesalonisyen"] },
    { names: { en: "2 Thessalonians", fr: "2 Thessaloniciens", ht: "2 Tesalonisyen" }, aliases: ["2thess", "2thessaloniciens", "2tesalonisyen"] },
    { names: { en: "1 Timothy", fr: "1 Timothée", ht: "1 Timote" }, aliases: ["1tim", "1timothee", "1timote"] },
    { names: { en: "2 Timothy", fr: "2 Timothée", ht: "2 Timote" }, aliases: ["2tim", "2timothee", "2timote"] },
    { names: { en: "Titus", fr: "Tite", ht: "Tit" }, aliases: ["titus", "tit", "tite"] },
    { names: { en: "Philemon", fr: "Philémon", ht: "Filemon" }, aliases: ["philem", "philemon", "filemon"] },
    { names: { en: "Hebrews", fr: "Hébreux", ht: "Ebre" }, aliases: ["heb", "hebreux", "ebre"] },
    { names: { en: "James", fr: "Jacques", ht: "Jak" }, aliases: ["jas", "james", "jacques", "jak"] },
    { names: { en: "1 Peter", fr: "1 Pierre", ht: "1 Pyè" }, aliases: ["1pet", "1pierre", "1pye"] },
    { names: { en: "2 Peter", fr: "2 Pierre", ht: "2 Pyè" }, aliases: ["2pet", "2pierre", "2pye"] },
    { names: { en: "1 John", fr: "1 Jean", ht: "1 Jan" }, aliases: ["1jn", "1john", "1jean", "1jan"] },
    { names: { en: "2 John", fr: "2 Jean", ht: "2 Jan" }, aliases: ["2jn", "2john", "2jean", "2jan"] },
    { names: { en: "3 John", fr: "3 Jean", ht: "3 Jan" }, aliases: ["3jn", "3john", "3jean", "3jan"] },
    { names: { en: "Jude", fr: "Jude", ht: "Jid" }, aliases: ["jude", "jid"] },
    { names: { en: "Revelation", fr: "Apocalypse", ht: "Revelasyon" }, aliases: ["rev", "apocalypse", "revelasyon"] }
]

function normalizeBookToken(value: string): string {
    return (value || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .replace(/[^a-z0-9]+/g, "")
}

const ALIAS_INDEX: { [alias: string]: BookNames } = {}
BOOKS.forEach((book) => {
    const keys = [book.names.en, book.names.fr, book.names.ht, ...book.aliases]
    keys.forEach((key) => {
        ALIAS_INDEX[normalizeBookToken(key)] = book.names
    })
})

export function parseBibleQuery(query: string): { book: string; rest: string } | null {
    const trimmed = (query || "").trim()
    if (!trimmed) return null

    const match = trimmed.match(/^((?:[1-3]\s*)?[\p{L}.]+)\s*(.*)$/u)
    if (!match) return null
    return { book: match[1], rest: match[2] || "" }
}

export function lookupBookNames(book: string): BookNames | null {
    return ALIAS_INDEX[normalizeBookToken(book)] || null
}

export function localizedBookName(book: number | string, language: string): string {
    const index = Number(book) - 1
    const names = BOOKS[index]?.names
    if (!names) return ""
    if (language === "fr" || language === "fr_FR") return names.fr
    if (language === "ht") return names.ht
    return names.en
}

export function languageFromBibleId(id: string, metadataLanguage = ""): "en" | "fr" | "ht" | "" {
    const lang = (metadataLanguage || "").toLowerCase()
    if (lang.startsWith("fr")) return "fr"
    if (lang.startsWith("ht") || lang.startsWith("hat")) return "ht"
    if (lang.startsWith("en")) return "en"
    if (id === "eeds-lsg") return "fr"
    if (id === "eeds-hc") return "ht"
    if (id === "eeds-kjv") return "en"
    return ""
}

export function expandBibleReference(query: string): string[] {
    const parsed = parseBibleQuery(query)
    if (!parsed) return [query.trim()].filter(Boolean)

    const names = lookupBookNames(parsed.book)
    const rest = parsed.rest.trim()
    const candidates = [query.trim()]
    if (names) {
        candidates.push(`${names.en} ${rest}`.trim(), `${names.fr} ${rest}`.trim(), `${names.ht} ${rest}`.trim())
    }

    return [...new Set(candidates.filter(Boolean))]
}

export function looksLikeBibleReference(query: string): boolean {
    const parsed = parseBibleQuery(query)
    if (!parsed) return false
    return !!lookupBookNames(parsed.book) && /\d/.test(parsed.rest)
}
