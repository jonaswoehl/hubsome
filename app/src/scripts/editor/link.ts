import type { EditorLinkGroup, Page, Post, Resource, ResourceIdentifier, ResourceUUID, SharedTemplate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getResourceUrl, getUrl } from "@src/scripts/route/site.js";
import { isItemPublished } from "@src/scripts/shared/visibility.js";

/**
 * what a card of the editor links to by its uuid (a field of type link): everything with an address on the website -
 * the pages, the posts and the items with a slug and a page that renders them, as the sitemap lists them
 */

/** the resources of hubsome whose items have an address, with the name of their group */
const resourceNative: { code: ResourceIdentifier; name: string }[] = [
    { code: "page", name: "Pages" },
    { code: "post", name: "Posts" },
    { code: "article", name: "Articles" },
    { code: "business", name: "Businesses" },
    { code: "member", name: "Members" }
];

/**
 * the items of a resource that have an address, published or not
 */
function getAddressed(resource: ResourceIdentifier): SharedTemplate[] {
    const item = core.cache.core.get<SharedTemplate>(resource) ?? [];
    return resource === "page" || resource === "post" ? item : item.filter(entry => entry.slug && entry.page_uuid);
}

/**
 * the name of an item: the field that names the items of its resource (`identifier`), else its title or name, the name
 * of a person, its slug
 */
function getName(entry: Record<string, unknown>, identifier: string | null | undefined): string {
    const person = [entry.first_name, entry.last_name].filter(value => typeof value === "string" && value.trim()).join(" ");
    for (const value of [identifier ? entry[identifier] : null, entry.title, entry.name, person, entry.slug]) {
        if (typeof value === "string" && value.trim()) {
            return value;
        }
        if (typeof value === "number") {
            return String(value);
        }
    }
    return String(entry.uuid);
}

/**
 * everything a card may link to, grouped by resource - without the resources the user may not open and those without
 * an item. also what the sitemap leaves out (e.g. the sign-in page, a draft), as it is linked nevertheless
 */
export function getLinkGroup(isAllowed: (resource: ResourceIdentifier) => boolean, translate: (term: string) => string): EditorLinkGroup[] {
    const resourceAll: { code: ResourceIdentifier; name: string; identifier?: string | null }[] = [
        ...resourceNative.map(item => ({ ...item, name: translate(item.name) })),
        ...(core.cache.core.get<Resource>("resource") ?? [])
            .map(({ code, name, identifier }) => ({ code, name, identifier: identifier ?? null }))
            .sort((a, b) => a.name.localeCompare(b.name))
    ];
    return resourceAll
        .filter(({ code }) => isAllowed(code))
        .map(({ code, name, identifier }) => ({
            resource: code,
            name,
            item: getAddressed(code)
                .map(entry => ({ uuid: entry.uuid, name: getName(entry as unknown as Record<string, unknown>, identifier) }))
                .sort((a, b) => a.name.localeCompare(b.name))
        }))
        .filter(group => group.item.length > 0);
}

/**
 * the address of an item in a language (the default one without) - null for one that is gone, has no address or is
 * not online
 */
export function getLinkUrl(uuid: ResourceUUID, locale?: string | null): string | null {
    for (const resource of [...resourceNative, ...(core.cache.core.get<Resource>("resource") ?? [])]) {
        const item = getAddressed(resource.code).find(entry => entry.uuid === uuid);
        if (!item) {
            continue;
        }
        if (!isItemPublished(item)) {
            return null;
        }
        if (resource.code === "page" || resource.code === "post") {
            return getUrl(item as unknown as Page | Post, locale, resource.code);
        }
        const page = core.cache.core.findResourceByKey<Page>("page", "uuid", item.page_uuid);
        return page?.published ? getResourceUrl({ slug: item.slug!, page_uuid: page.uuid }, locale) : null;
    }
    return null;
}
