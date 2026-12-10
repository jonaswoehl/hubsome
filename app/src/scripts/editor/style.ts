import type { HelperOptions, Setting } from "@src/types/index.js";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import { getEditorCardStylesheet, getEditorClassPrefix } from "./editor-card.js";
import svg from "../helper/svg.js";

/**
 * the basic styles of the cards of the editor: one stylesheet for all of them, linked in the head of a page that shows
 * cards - those of its content, of a description or of a field of type editor alike - and kept by the browser across
 * pages. the head is made before the page is rendered, so the link goes in first and leaves again once the rendered
 * page holds no card (see `getSiteHtml` of `route/inject`)
 */

/** the path the stylesheet is served at, see `routes/index` */
export const editorCardStylesheetPath = `/${config.app.runtime.alias}/assets/styles/editor-cards.css`;

/**
 * whether the stylesheet is delivered - the settings of the editor decide (`SettingThemeEditor.default_styles`): as
 * the active theme says (unless `setting.editor.default_styles` of its config.json is false), always or never
 */
export function isEditorCardStyleActive(): boolean {
    switch (core.cache.core.get<Setting>("setting")?.theme?.editor?.default_styles) {
        case "on":
            return true;
        case "off":
            return false;
        default:
            return core.cache.theme.get("data")?.config?.setting?.editor?.default_styles !== false;
    }
}

/** the stylesheet of the cards with its version - to serve it */
export function getEditorCardStyle(): { css: string; version: string } {
    return getEditorCardStylesheet(getEditorClassPrefix());
}

/** the link to the stylesheet of the cards for the head of a page - null while the settings deliver none */
export function getEditorCardStyleLink(): string | null {
    if (!isEditorCardStyleActive()) {
        return null;
    }
    const { css, version } = getEditorCardStyle();
    return css ? `<link rel="stylesheet" href="${editorCardStylesheetPath}?v=${version}" data-core-type="editor-card">` : null;
}

/**
 * the markup of an icon of the backend (`static/assets/icons/<name>.svg`, google material icons) - read and cached by
 * the svg helper, as `{{{svg "icons/<name>.svg"}}}` in a view of the backend. null for a name that is no icon
 */
export function getEditorCardIcon(name: string): string | null {
    if (!/^[a-z0-9-]+$/.test(name)) {
        return null;
    }
    const options = { data: { engine: { identifier: "backend" } }, hash: { "data-icon": name } } as unknown as HelperOptions;
    return svg(`icons/${name}.svg`, options);
}
