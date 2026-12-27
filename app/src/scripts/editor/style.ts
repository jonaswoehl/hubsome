import type { HelperOptions } from "@src/types/index.js";

import svg from "../helper/svg.js";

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
