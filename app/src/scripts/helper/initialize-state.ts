import type { HelperScope, InitializeState } from "@types";

import initialize from "@src/scripts/initialize/index.js";

export const scope: HelperScope = "backend";

/**
 * what an extension keeps of an item with the mode `merge` of `…/initialize` and which of its properties were changed
 * in the backend - null for an item no extension keeps, see `InitializeState`
 * {{#with (initializeState "page" uuid)}} … {{/with}}
 */
export default function (resource: unknown, uuid: unknown): InitializeState | null {
    if (typeof resource !== "string" || typeof uuid !== "string" || !initialize.hasAdapter(resource)) {
        return null;
    }
    try {
        return initialize.merge.getState(initialize.getAdapter(resource), uuid);
    } catch (error) {
        return null;
    }
}
