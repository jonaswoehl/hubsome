import type { InitializeAdapter, InitializePresentation, Page, PageUpdate, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";

/** the links of a page as uuids - the cache holds the linked items */
const link = ["collection", "tag", "policy"] as const;

/** the values stored as delivered - text, switches and the uuids of the links */
const PLAIN = new Set([
    "slug",
    "title",
    "meta_title",
    "meta_description",
    "published",
    "restricted",
    "search_exclude",
    "sitemap_exclude",
    "param_allow"
]);

function uuids(value: unknown): ResourceUUID[] | null {
    if (!Array.isArray(value) || value.length === 0) {
        return null;
    }
    return value.map((item) => (typeof item === "string" ? item : (item as { uuid: ResourceUUID }).uuid));
}

/** the text of the blocks of the editor - a card with fields holds them as json, shown indented */
function blockText(value: unknown): InitializePresentation | undefined {
    if (typeof value === "string") {
        return { type: "lines", line: value.split(/\r?\n/) };
    }
    if (!Array.isArray(value)) {
        return undefined;
    }
    const line: string[] = [];
    for (const block of value as { type?: string; data?: unknown }[]) {
        if (value.length > 1) {
            line.push(`── ${block?.type ?? "block"} ──`);
        }
        let data = block?.data;
        if (typeof data === "string") {
            try {
                const parsed: unknown = JSON.parse(data);
                if (parsed && typeof parsed === "object") {
                    data = JSON.stringify(parsed, null, 2);
                }
            } catch {}
        }
        line.push(...String(data ?? "").split(/\r?\n/));
    }
    return { type: "lines", line };
}

/** the names of linked items, in their order - the uuid of one that no longer exists */
function linkText(resource: string, value: unknown): InitializePresentation {
    const line = (uuids(value) ?? []).map(function (uuid) {
        const item = core.cache.core.findResourceByKey<Record<string, unknown>>(resource, "uuid", uuid);
        return String(item?.name ?? item?.title ?? item?.slug ?? uuid);
    });
    return { type: "lines", line };
}

function getCached(uuid: ResourceUUID): Page | null {
    return core.cache.core.findResourceByKey<Page>("page", "uuid", uuid);
}

/**
 * writes these values to a page and keeps the rest - as `page/initialize` does, which writes the pages of an
 * extension: the links that are not given stay as they are
 */
export async function writePage(uuid: ResourceUUID, data: Record<string, unknown>, updatedBy: string): Promise<void> {
    const pageCurrent = await database.page.data.get(uuid);
    if (!pageCurrent) {
        throw `page ${uuid} not found`;
    }
    const page = (await database.page.shared.extend(pageCurrent)) as Page;
    const column = Object.fromEntries(Object.entries(data).filter(([key]) => !(link as readonly string[]).includes(key)));
    await database.page.data.update({ ...page, ...column, uuid, updated_by: updatedBy } as unknown as PageUpdate);
    const linkMap: Record<string, ResourceUUID[] | null> = {};
    for (const { code } of database.page.shared.extendableResources) {
        linkMap[code] = data[code] !== undefined ? uuids(data[code]) : uuids((page as Record<string, unknown>)[code]);
    }
    await database.resource_has_resource.all.updateExtendableResources(
        "page",
        { uuid, ...linkMap },
        database.page.shared.extendableResources
    );
    await core.cache.core.updateResource("page", uuid);
    await locale.dictionary.indexSite("page", core.cache.core.getResourceByKey<Page>("page", "uuid", uuid));
    for (const resource of ["locale", "navigation"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}

const adapter: InitializeAdapter = {
    resource: "page",
    property: {
        slug: "Slug",
        title: "Title",
        content: "Content",
        description: "Description",
        meta_title: "Meta title",
        meta_description: "Meta description",
        published: "Published",
        restricted: "Restricted access",
        search_exclude: "Exclude from search",
        sitemap_exclude: "Exclude from sitemap",
        param_allow: "Respect request parameters",
        collection: "Collection",
        tag: "Tags",
        policy: "Access"
    },
    snapshot(uuid) {
        const page = getCached(uuid);
        if (!page) {
            return null;
        }
        const item = page as unknown as Record<string, unknown>;
        const snapshot: Record<string, unknown> = {};
        for (const property of Object.keys(adapter.property)) {
            snapshot[property] = (link as readonly string[]).includes(property)
                ? uuids(item[property])
                : item[property] ?? null;
        }
        return snapshot;
    },
    normalize(property, value) {
        if ((link as readonly string[]).includes(property)) {
            return uuids(value);
        }
        return PLAIN.has(property) ? value ?? null : undefined;
    },
    write: writePage,
    present(property, value) {
        switch (property) {
            case "content":
            case "description":
                return blockText(value);
            case "collection":
            case "tag":
            case "policy":
                return linkText(property, value);
        }
        return undefined;
    },
    updatedBy(uuid) {
        return getCached(uuid)?.updated_by ?? null;
    }
};

export default adapter;
