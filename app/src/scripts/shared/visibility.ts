import type { Resource, ResourceIdentifier, ResourceReader, ResourceVisibility } from "@src/types/index.js";

import database, { getDatabaseModule } from "@src/scripts/database/index.js";
import { get } from "@src/scripts/core/cache/core.js";

/**
 * which items of a resource a reader may see. two checks, the first one for every resource:
 *
 * 1. `published` - a resource whose table (or the template of a custom resource) has the column `published` delivers
 *    an item outside the backend only once it is published: the theme context, the member api, api keys, the mcp.
 *    `active` is something else - whether a function or an account is switched on (an api key, a webhook, a member)
 * 2. `isVisible` - a resource of hubsome open for reading exports it from `database/<code>/shared.ts` (see
 *    `ResourceVisibility`), one without it is not open at all. it checks what the resource adds, e.g. its policies.
 *    custom resources have no module there - their member access rules decide
 */

/** the check of a resource, null for one that is not open for reading */
export function getVisibility(resource: ResourceIdentifier | string): ResourceVisibility | null {
    return getDatabaseModule(resource)?.shared?.isVisible ?? null;
}

/**
 * the columns of a resource - of its table in `database/<code>/setup.ts`, or of the template a custom resource is
 * built on. null for a resource that is unknown
 */
export function getSchemaColumn(resource: ResourceIdentifier | string): Record<string, unknown> | null {
    const own = getDatabaseModule(resource)?.setup?.column;
    if (own) {
        return own;
    }
    const template = get<Resource>("resource")?.find(item => item.code === resource)?.template;
    if (!template) {
        return null;
    }
    // the template `shared` is no resource of its own, so getDatabaseModule leaves it out - read it directly, or a
    // custom resource on it would count as one without `published` and deliver its unpublished items
    if (template === "shared") {
        return database.shared.setup.column;
    }
    return getDatabaseModule(template)?.setup?.column ?? null;
}

/** whether the items of a resource carry `published` - and are delivered outside the backend only once they are */
export function hasPublication(resource: ResourceIdentifier | string): boolean {
    const column = getSchemaColumn(resource);
    return column !== null && "published" in column;
}

/** whether an item is published - true for an item of a resource without `published` */
export function isPublished(resource: ResourceIdentifier | string, item: Record<string, unknown>): boolean {
    return !hasPublication(resource) || item.published === true || item.published === 1;
}

/**
 * whether an item with a page of its own (an alias, e.g. an article or an item of a custom resource) is online: not
 * unpublished and, on a template whose items are accounts (business), not switched off
 */
export function isItemPublished(item: { published?: unknown; active?: unknown }): boolean {
    return item.published !== false && item.published !== 0 && item.active !== false && item.active !== 0;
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
 * whether a reader may see an item - published (where the resource knows it) and passed by the check of the
 * resource, true for a resource without either
 */
export function isVisibleTo(resource: ResourceIdentifier | string, item: Record<string, unknown>, reader: ResourceReader): boolean {
    if (!isPublished(resource, item)) {
        return false;
    }
    const check = getVisibility(resource);
    return check ? check(item, reader) : true;
}
