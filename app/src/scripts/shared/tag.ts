import type { ResourceUUID, Tag } from "@src/types/index.js";

import { get, onChange } from "@src/scripts/core/cache/core.js";

/**
 * the tags switched off in the backend never reach the website: neither as a list of the context (`@root.tag`) nor
 * among the tags of an item (e.g. `tag` of a page). the tags of an item are copies made as the item was cached, so
 * their `active` may be outdated - the tags of the cache decide
 */

/** the uuids of the inactive tags, read anew once the tags in the cache change */
let tagInactive: Set<ResourceUUID> | null = null;

onChange(resource => {
    if (resource === "tag" || resource === "*") {
        tagInactive = null;
    }
});

function getTagInactive(): Set<ResourceUUID> {
    if (!tagInactive) {
        tagInactive = new Set(
            (get<Tag>("tag") ?? [])
                .filter(item => !item.active)
                .map(item => item.uuid)
        );
    }
    return tagInactive;
}

export function isTagActive(tag: { uuid: ResourceUUID } | null | undefined): boolean {
    return Boolean(tag) && !getTagInactive().has(tag!.uuid);
}

/**
 * the active tags of a list - the list itself when all of them are
 */
export function getActiveTag<T extends { uuid: ResourceUUID }>(tagList: T[]): T[] {
    const inactive = getTagInactive();
    if (inactive.size === 0 || !tagList.some(item => inactive.has(item.uuid))) {
        return tagList;
    }
    return tagList.filter(item => !inactive.has(item.uuid));
}

/**
 * an item without its inactive tags - the item itself when it has none, a shallow copy otherwise, so the item of the
 * cache stays as it is (the backend shows and saves all of its tags)
 */
export function withoutInactiveTag<T>(item: T): T {
    const tagList = (item as { tag?: unknown } | null)?.tag;
    if (!Array.isArray(tagList)) {
        return item;
    }
    const tagActive = getActiveTag(tagList as { uuid: ResourceUUID }[]);
    if (tagActive === tagList) {
        return item;
    }
    return { ...item, tag: tagActive };
}

/**
 * the items of a list without their inactive tags - the list itself when no item has one
 */
export function withoutInactiveTagAll<T>(items: T[]): T[] {
    let changed = false;
    const result = items.map(function (item) {
        const itemResult = withoutInactiveTag(item);
        changed ||= itemResult !== item;
        return itemResult;
    });
    return changed ? result : items;
}
