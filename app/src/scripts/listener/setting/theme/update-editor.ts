import type { Context, ListenerTarget, SettingThemeEditorDefaultStyles } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, never>, utility: Context) {
    const { client, hook, locale, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const classPrefix = getValueFromTarget<string>("class_prefix", target, "string") ?? "";
        // a number input may come as its text
        const maxDepth = Number(getValueFromTarget<string | number>("max_depth", target));
        const defaultStyles = getValueFromTarget<string>("default_styles", target, "string") as SettingThemeEditorDefaultStyles;
        await hook["setting/theme/update-editor"]({ class_prefix: classPrefix, max_depth: maxDepth, default_styles: defaultStyles });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("The settings of the editor were updated.")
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
