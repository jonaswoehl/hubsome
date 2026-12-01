import type { ResourceUUID, Tag } from "@src/types/index.js";

import { get, onChange } from "@src/scripts/core/cache/core.js";

/**
 * the tags not published in the backend never reach the website: neither as a list of the context (`@root.tag`) nor
 * among the tags of an item (e.g. `tag` of a page). the tags of an item are copies made as the item was cached, so
 * their `published` may be outdated - the tags of the cache decide
 */

/** the uuids of the unpublished tags, read anew once the tags in the cache change */
let tagUnpublished: Set<ResourceUUID> | null = null;

onChange(resource => {
    if (resource === "tag" || resource === "*") {
        tagUnpublished = null;
    }
});

function getTagUnpublished(): Set<ResourceUUID> {
    if (!tagUnpublished) {
        tagUnpublished = new Set(
            (get<Tag>("tag") ?? [])
                .filter(item => !item.published)
                .map(item => item.uuid)
        );
    }
    return tagUnpublished;
}

export function isTagPublished(tag: { uuid: ResourceUUID } | null | undefined): boolean {
    return Boolean(tag) && !getTagUnpublished().has(tag!.uuid);
}

/**
 * the published tags of a list - the list itself when all of them are
 */
export function getPublishedTag<T extends { uuid: ResourceUUID }>(tagList: T[]): T[] {
    const unpublished = getTagUnpublished();
    if (unpublished.size === 0 || !tagList.some(item => unpublished.has(item.uuid))) {
        return tagList;
    }
    return tagList.filter(item => !unpublished.has(item.uuid));
}

/**
 * an item without its unpublished tags - the item itself when it has none, a shallow copy otherwise, so the item of the
 * cache stays as it is (the backend shows and saves all of its tags)
 */
export function withoutUnpublishedTag<T>(item: T): T {
    const tagList = (item as { tag?: unknown } | null)?.tag;
    if (!Array.isArray(tagList)) {
        return item;
    }
    const tagPublished = getPublishedTag(tagList as { uuid: ResourceUUID }[]);
    if (tagPublished === tagList) {
        return item;
    }
    return { ...item, tag: tagPublished };
}

/**
 * the items of a list without their unpublished tags - the list itself when no item has one
 */
export function withoutUnpublishedTagAll<T>(items: T[]): T[] {
    let changed = false;
    const result = items.map(function (item) {
        const itemResult = withoutUnpublishedTag(item);
        changed ||= itemResult !== item;
        return itemResult;
    });
    return changed ? result : items;
}
