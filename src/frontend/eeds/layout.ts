export type AppPage = "show" | "edit" | "stage" | "draw" | "settings" | string

/** EEDS Presenter is the only main workspace. The stock/classic FreeShow layout is not available. */
export const EEDS_LAYOUT_ALWAYS_ON = true

/** There is no Hybrid/Stock switcher in the EEDS Presenter UI. */
export const LAYOUT_SWITCHER_ENABLED = false

export function usesEedsWorkspace(page: AppPage, focusMode: boolean): boolean {
    return EEDS_LAYOUT_ALWAYS_ON && page === "show" && !focusMode
}

export function usesStockShowLayout(_page?: AppPage, _focusMode?: boolean, _legacyHybridFlag?: unknown): boolean {
    return false
}

export function hasLayoutSwitcher(): boolean {
    return LAYOUT_SWITCHER_ENABLED
}
