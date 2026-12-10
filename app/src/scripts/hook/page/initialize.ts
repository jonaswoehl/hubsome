import type { InitializeOptions, Page, PageInsert, ResourceBase, ResourceUUID } from "@types";

import fs from "fs/promises";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";
import initialize from "@src/scripts/initialize/index.js";

type PageInitializeData = PageInsert & {
    collection?: ResourceUUID[] | null;
    tag?: ResourceUUID[] | null;
    policy?: ResourceUUID[] | null;
};

type PageInitializeOptions = InitializeOptions & {
    file?: {
        /** file path to the html content, utf-8 encoded */
        html?: string | undefined;
        /** file path to the css content, utf-8 encoded */
        css?: string | undefined;
        /** file path to the js content, utf-8 encoded */
        js?: string | undefined;
        /** if true, changes to the file are automatically synced to the database */
        watch?: boolean | undefined;
    };
};

/**
 * compares the provided page data with the current database version and overwrites it, if changes are detected -
 * with the mode `merge` only the properties that were not changed in the backend, see `scripts/initialize`
 */
export default async function (
    pageData: PageInitializeData,
    options?: PageInitializeOptions
): Promise<Page | void> {
    if (options?.file?.watch) {
        const ac = new AbortController();
        const { signal } = ac;
        for (const property of ["html", "css", "js"] as const) {
            if (!options.file[property]) {
                continue;
            }
            const watcher = fs.watch(options.file[property], { signal });
            (async function () {
                for await (const event of watcher) {
                    switch (event.eventType) {
                        case "change":
                            await processInitialize(pageData, options);
                            break;
                    }
                }
            })();
        }
    }
    return await processInitialize(pageData, options);

    async function processInitialize(
        pageData: PageInitializeData,
        options?: PageInitializeOptions
    ): Promise<Page | void> {
        const { uuid, slug } = pageData;
        if (!slug && !uuid) {
            throw "page is missing uuid or slug as identifier";
        }
        if (options?.mode === "merge") {
            return await processMerge(pageData, options);
        }
        const pageCurrent = uuid
            ? await database.page.data.get(uuid)
            : await database.page.data.getBySlug(slug);
        if (pageCurrent) {
            await database.page.shared.extend(pageCurrent);
            // kept with `sync` from now on - what `merge` kept of it is no longer offered
            await initialize.state.remove("page", pageCurrent.uuid);
        }
        const pageUpdated = pageCurrent ?? pageData;
        if (!pageUpdated.uuid) {
            pageUpdated.uuid = shared.uuid.create();
        }
        if (!pageUpdated.slug) {
            throw "page is missing slug";
        }
        if (options?.file) {
            pageUpdated.content = await readContent(options.file);
        }
        if (pageCurrent) {
            const updated = (
                Object.keys(pageUpdated) as Array<keyof PageInsert>
            ).some(function (item) {
                if (["updated_at", "updated_by"].includes(item)) {
                    return false;
                }
                return pageUpdated[item] !== pageData[item];
            });
            if (!updated) return
            await database.page.data.update({
                ...pageCurrent,
                ...pageData,
                // whoever initializes it now - not the one who changed the stored record last
                updated_by: (pageData as { updated_by?: string }).updated_by ?? pageData.created_by
            });
            // reverse extended resources so they only contain a uuid array,
            // preferring the value newly provided in pageData over the
            // (already-extended) current value of pageCurrent/pageUpdated
            for (const item of database.page.shared.extendableResources) {
                const providedValue = (pageData as Record<string, any>)[
                    item.code
                ];
                if (providedValue !== undefined) {
                    (pageUpdated as Page)[item.code] = providedValue;
                    continue;
                }
                (pageUpdated as Page)[item.code] =
                    (pageUpdated as Page)[item.code]?.map(function (
                        item: ResourceBase
                    ) {
                        return item.uuid;
                    }) ?? null;
            }
            await database.resource_has_resource.all.updateExtendableResources(
                "page",
                pageUpdated,
                database.page.shared.extendableResources
            );
            await core.cache.core.updateResource("page", pageUpdated.uuid);
        } else {
            return await createPage({ ...(pageUpdated as PageInitializeData), uuid: pageUpdated.uuid });
        }
        return await finish(pageUpdated.uuid);
    }

    /**
     * the mode `merge`: the page by its uuid, else by its slug - or the one the extension delivered with this slug, as
     * the backend may have changed it
     */
    async function processMerge(pageData: PageInitializeData, options: PageInitializeOptions): Promise<Page | void> {
        const source = pageData.created_by;
        if (!source) {
            throw "no creating resource defined";
        }
        const { uuid, slug } = pageData;
        let pageCurrent = uuid ? await database.page.data.get(uuid) : await database.page.data.getBySlug(slug);
        if (!pageCurrent && !uuid && slug) {
            const record = initialize.state.findDelivered("page", source, "slug", slug);
            pageCurrent = record ? await database.page.data.get(record.resource_uuid) : null;
        }
        const delivered: PageInitializeData = { ...pageData };
        if (options.file) {
            delivered.content = await readContent(options.file);
        }
        const adapter = initialize.getAdapter("page");
        if (!pageCurrent) {
            const page = await createPage({ ...delivered, uuid: uuid ?? shared.uuid.create() });
            await initialize.merge.created(adapter, page.uuid, { ...delivered }, source);
            return page;
        }
        const written = await initialize.merge.merge(adapter, pageCurrent.uuid, { ...delivered }, source);
        if (!written) return
        return core.cache.core.getResourceByKey("page", "uuid", pageCurrent.uuid);
    }

    /** the content of the page from its files */
    async function readContent(file: NonNullable<PageInitializeOptions["file"]>): Promise<NonNullable<Page["content"]>> {
        const content: NonNullable<Page["content"]> = [];
        for (const property of ["html", "css", "js"] as const) {
            if (!file[property]) {
                continue;
            }
            content.push({
                type: property,
                data: (await fs.readFile(file[property], {
                    encoding: "utf-8"
                })) ?? null
            });
        }
        return content;
    }

    async function createPage(pageCreate: PageInitializeData & { uuid: ResourceUUID }): Promise<Page> {
        await database.page.data.create(pageCreate);
        await database.resource_has_resource.all.updateExtendableResources(
            "page",
            pageCreate,
            database.page.shared.extendableResources
        );
        await core.cache.core.addResource("page", pageCreate.uuid);
        return await finish(pageCreate.uuid);
    }

    /** the dictionary, the cache and the sessions after a page was written */
    async function finish(pageUuid: ResourceUUID): Promise<Page> {
        await locale.dictionary.indexSite(
            "page",
            core.cache.core.getResourceByKey<Page>(
                "page",
                "uuid",
                pageUuid
            )
        );
        for (const resource of ["locale", "navigation"]) {
            await core.cache.core.initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return core.cache.core.getResourceByKey(
            "page",
            "uuid",
            pageUuid
        );
    }
}
