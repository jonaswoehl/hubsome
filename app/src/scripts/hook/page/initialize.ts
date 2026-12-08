import type { Page, PageInsert, ResourceBase } from "@types";

import fs from "fs/promises";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";

type PageInitializeOptions = {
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
 * compares the provided page data with the current database version and overwrites it, if changes are detected
 */
export default async function (
    pageData: PageInsert & {
        tag?: string[] | null;
    },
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
        pageData: PageInsert & {
            tag?: string[] | null;
        },
        options?: PageInitializeOptions
    ): Promise<Page | void> {
        const { uuid, slug } = pageData;
        if (!slug && !uuid) {
            throw "page is missing uuid or slug as identifier";
        }
        const pageCurrent = uuid
            ? await database.page.data.get(uuid)
            : await database.page.data.getBySlug(slug);
        if (pageCurrent) {
            await database.page.shared.extend(pageCurrent);
        }
        const pageUpdated = pageCurrent ?? pageData;
        if (!pageUpdated.uuid) {
            pageUpdated.uuid = shared.uuid.create();
        }
        if (!pageUpdated.slug) {
            throw "page is missing slug";
        }
        if (options?.file) {
            pageUpdated.content = [];
            for (const property of ["html", "css", "js"] as const) {
                if (!options.file[property]) {
                    continue;
                }
                pageUpdated.content.push({
                    type: property,
                    data: (await fs.readFile(options.file[property], {
                        encoding: "utf-8"
                    })) ?? null
                })
            }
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
            if (!updated) {
                console.log(`no update for ${pageData.slug}`);
                return;
            }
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
            await database.page.data.create(pageUpdated);
            await database.resource_has_resource.all.updateExtendableResources(
                "page",
                pageUpdated,
                database.page.shared.extendableResources
            );
            await core.cache.core.addResource("page", pageUpdated.uuid);
        }
        await locale.dictionary.indexSite(
            "page",
            core.cache.core.getResourceByKey<Page>(
                "page",
                "uuid",
                pageUpdated.uuid
            )
        );
        for (const resource of ["locale", "navigation"]) {
            await core.cache.core.initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return core.cache.core.getResourceByKey(
            "page",
            "uuid",
            pageUpdated.uuid
        );
    }
}
