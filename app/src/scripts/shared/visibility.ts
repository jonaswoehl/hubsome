import type {  ResourceIdentifier, ResourceReader, ResourceVisibility } from "@src/types/index.js";

import database, { getDatabaseModule } from "@src/scripts/database/index.js";

/**
 * which items of a resource of hubsome a reader may see - by convention: a resource open for reading exports
 * `isVisible` from `database/<code>/shared.ts` (see `ResourceVisibility`), one without it is not open at all. custom
 * resources have no module there - their member access rules decide
 */

/** the check of a resource, null for one that is not open for reading */
export function getVisibility(resource: ResourceIdentifier | string): ResourceVisibility | null {
    return getDatabaseModule(resource)?.shared?.isVisible ?? null;
}

/**
 * whether member access rules (of an admin or an extension) may open a resource of hubsome - one open for reading
 * always, any other only when its `database/<code>/shared.ts` exports `memberAccessAllowed = true`. what holds data of
 * the system (users, tokens, keys) never says so
 */
export function isMemberAccessAllowed(resource: ResourceIdentifier | string): boolean { 
    return getVisibility(resource) !== null || getDatabaseModule(resource)?.shared?.memberAccessAllowed === true;
}

/** 
 * every resource of hubsome open for reading 
 */
export function getVisibleResourceAll(): string[] {
    return Object.keys(database).filter(code => getVisibility(code) !== null);
}

/** 
 * whether a reader may see an item - true for a resource without a check of its own (a custom one) 
 */
export function isVisibleTo(resource: ResourceIdentifier | string, item: Record<string, unknown>, reader: ResourceReader): boolean {
    const check = getVisibility(resource);
    return check ? check(item, reader) : true;
}
