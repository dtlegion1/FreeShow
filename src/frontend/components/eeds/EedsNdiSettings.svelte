<script lang="ts">
    import { language, outputs, special } from "../../stores"
    import { eedsText } from "../../eeds/i18n"
    import { readEedsNdiSettings } from "../../eeds/ndiOutput"
    import { applyEedsNdiSettings } from "../../eeds/ndiOutputApply"
    import Title from "../input/Title.svelte"
    import MaterialTextInput from "../inputs/MaterialTextInput.svelte"
    import MaterialToggleSwitch from "../inputs/MaterialToggleSwitch.svelte"

    $: t = (key: string) => eedsText(key, $language)
    $: settings = readEedsNdiSettings($special, $outputs)

    function update(partial: { enabled?: boolean; sourceName?: string; stageEnabled?: boolean }) {
        applyEedsNdiSettings(partial)
    }
</script>

<div class="eeds-ndi" data-testid="eeds-ndi-settings">
    <Title label={t("ndiTitle")} icon="ndi" />
    <p class="hint">{t("ndiHint")}</p>

    <MaterialToggleSwitch label={t("ndiEnable")} checked={settings.enabled} defaultValue={false} on:change={(e) => update({ enabled: e.detail })} />
    <MaterialTextInput label={t("ndiSourceName")} value={settings.sourceName} defaultValue="EEDS Presenter" on:change={(e) => update({ sourceName: e.detail })} />
    <MaterialToggleSwitch label={t("ndiStage")} checked={settings.stageEnabled} defaultValue={false} disabled={!settings.enabled} on:change={(e) => update({ stageEnabled: e.detail })} />
    <p class="hint">{t("ndiAlpha")}</p>

    <p class="hint">
        {t("ndiObsHint")}
        <a href="https://ndi.video/" target="_blank" rel="noreferrer">https://ndi.video/</a>
    </p>
    <p class="license">{t("ndiLicense")}</p>
</div>

<style>
    .eeds-ndi {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 18px;
        padding-bottom: 12px;
        border-bottom: 1px solid var(--primary-lighter);
    }
    .hint,
    .license {
        margin: 0;
        font-size: 0.85em;
        opacity: 0.75;
        line-height: 1.4;
    }
    .license {
        opacity: 0.6;
    }
    a {
        color: inherit;
    }
</style>
