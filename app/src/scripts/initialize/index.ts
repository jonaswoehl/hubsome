import type { InitializeAdapter } from "@src/types/index.js";

import page from "./page.js";
import navigation from "./navigation.js";
import * as merge from "./merge.js";
import * as compare from "./compare.js";
import * as state from "./state.js";

/**
 * the mode `merge` of `…/initialize`: an extension delivers the content of an item, the backend may change it -
 * property by property, a change of the backend is kept and the version of the extension is offered there. see
 * `merge.ts` for how, `state.ts` for what is kept
 */
const adapter: Record<string, InitializeAdapter> = { page, navigation };

export function getAdapter(resource: string): InitializeAdapter {
    const item = Object.hasOwn(adapter, resource) ? adapter[resource] : undefined;
    if (!item) {
        throw `${resource} is not kept by extensions`;
    }
    return item;
}

export function hasAdapter(resource: string): boolean {
    return Object.hasOwn(adapter, resource);
}

export default { adapter, compare, getAdapter, hasAdapter, merge, state };
