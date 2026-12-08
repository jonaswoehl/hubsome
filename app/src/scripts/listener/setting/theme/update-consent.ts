import type { Context, ListenerTarget, SettingThemeConsentBanner } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, never>, utility: Context) {
    const { client, hook, locale, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const banner = getValueFromTarget<string>("banner", target, "string") as SettingThemeConsentBanner;
        // an empty field is stored as none - the text of the theme or of hubsome is shown then
        const title = getValueFromTarget<string>("title", target, "string") ?? null;
        const description = getValueFromTarget<string>("description", target, "string") ?? null;
        const privacyUrl = getValueFromTarget<string>("privacy_url", target, "string") ?? null;
        await hook["setting/theme/update-consent"]({ banner, title, description, privacy_url: privacyUrl });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("The settings of the cookie banner were updated.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the theme settings: {error}", { error })
        );
        throw error;
    }
}
