<script lang="ts">
    import { language, outputs, showsCache } from "../../stores"
    import { eedsText } from "../../eeds/i18n"
    import { getSlideText } from "../edit/scripts/textStyle"
    import { getActiveOutputs } from "../helpers/output"
    import { getLayoutRef } from "../helpers/show"
    import { _show } from "../helpers/shows"

    $: t = (key: string) => eedsText(key, $language)
    $: outputId = getActiveOutputs($outputs, true, true, true)[0]
    $: outSlide = outputId ? $outputs[outputId]?.out?.slide : null
    $: nextText = getNextText(outSlide, $showsCache)

    function getNextText(slide: any, _cache: any) {
        if (!slide?.id || slide.id === "temp") {
            const nextTemp = slide?.nextSlides?.[0]
            if (nextTemp) return Array.isArray(nextTemp) ? nextTemp.map((item: any) => getSlideText({ items: [item] } as any)).join(" ") : String(nextTemp)
            return ""
        }

        const ref = getLayoutRef(slide.id)
        const next = ref[(slide.index || 0) + 1]
        if (!next) return ""
        const nextSlide = _show(slide.id).slides([next.id]).get()?.[0]
        return getSlideText(nextSlide || null)
    }
</script>

<div class="next" data-testid="eeds-next-slide">
    <div class="label">{t("nextSlide")}</div>
    <div class="text">{nextText || t("endOfShow")}</div>
</div>

<style>
    .next {
        padding: 8px 10px;
        background: #101114;
        border-top: 1px solid #2c2c30;
        min-height: 64px;
    }
    .label {
        font-size: 0.7em;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        opacity: 0.65;
        margin-bottom: 4px;
    }
    .text {
        font-size: 0.9em;
        white-space: pre-wrap;
        max-height: 72px;
        overflow: hidden;
    }
</style>
