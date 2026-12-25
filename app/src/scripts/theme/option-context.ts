/**
 * the values of the options of the active theme (see `theme/option`) for a request - the stored ones, or those of the
 * preview in the backend while a user tries out changes they did not save
 */

import type { SessionCache, SessionId, Setting, ThemeConfigValues, ThemeContext, ThemeOption } from "@types";

import core from "@src/scripts/core/index.js";
import { createPreviewDraft, previewQueryName } from "@src/scripts/shared/preview.js";
import { getThemeOption, resolveThemeConfig } from "./option.js";

/** the query parameter of a page of the preview - without it a page never shows a draft, not even to the user who made it */
export const themePreviewQueryName = previewQueryName.theme;

/**
 * the values that are tried out, by the session of the user who does, with the theme they belong to - see
 * shared/preview
 */
const draft = createPreviewDraft<{ theme: string; value: Record<string, unknown> }>();

/** 
 * the options of the active theme, with the name its values are stored under - the directory, which an update keeps 
 */
export function getActiveThemeOption(): { name: string; option: Record<string, ThemeOption> } {
    const theme = core.cache.theme.get("data");
    if (!theme) {
        throw "can not find active theme data";
    }
    return { name: theme.file.name, option: getThemeOption(theme.config) };
}

/** 
 * the values of the options of the active theme as they are saved 
 */
export function getThemeConfig(): ThemeConfigValues {
    const { name, option } = getActiveThemeOption();
    return resolveThemeConfig(option, core.cache.core.get<Setting>("setting").theme.config.value[name]);
}

/** 
 * keeps the values of the form for the preview of a session, until they are saved or dropped 
 */
export function setThemePreview(sessionId: SessionId, value: Record<string, unknown>): void {
    draft.set(sessionId, "theme", { theme: getActiveThemeOption().name, value });
}

/**
 * drops the values of the preview of a session - once they are saved
 */
export function clearThemePreview(sessionId: SessionId): void {
    draft.clear(sessionId, "theme");
}

/**
 * `theme` of the template context. it follows the address of the request rather than the session, as a session has one
 * context for all its pages: the next page opened without the parameter of the preview shows what is saved again
 */
export function getThemeContext(context: Pick<SessionCache, "connection" | "session">): ThemeContext | null {
    const theme = core.cache.theme.get("data");
    if (!theme) {
        return null;
    }
    const preview = context.connection?.request?.query?.[themePreviewQueryName] !== undefined && context.session?.id
        ? draft.get(context.session.id, "theme")
        : null;
    const valid = preview && preview.theme === theme.file.name;
    return {
        // of the config.json, as the row of the theme keeps those it was registered with
        name: theme.config.information.name,
        version: theme.config.information.version,
        config: valid ? resolveThemeConfig(getThemeOption(theme.config), preview.value) : getThemeConfig()
    };
}
