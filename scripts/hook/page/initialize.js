import * as database from "../../database/index.js";
import * as core from "../../core/index.js";
import * as locale from "../../locale/index.js";
import * as shared from "../../shared/index.js";
import { promises as fs } from "fs";

/**
 * compares the provided page data with the current database version and overwrites it, if changes are detected
 * @param {import("@hubsome/types").Page} pageData 
 * @param {object} [options]
 * @param {object} [options.file]
 * @param {string} [options.file.html] file path to the html content, utf-8 encoded
 * @param {string} [options.file.css] file path to the css content, utf-8 encoded
 * @param {string} [options.file.js] file path to the js content, utf-8 encoded
 * @param {boolean} [options.file.watch] if true, changes to the file are automatically synced to the database
 */
export default async function (pageData, options) {
    if (options?.file.watch) {
        const ac = new AbortController();
        const { signal } = ac;
        for (const property of ["html", "css", "js"]) {
            if (!options.file[property]) {
                continue
            }
            const watcher = fs.watch(options.file[property], { signal });
            (async function () {
                for await (const event of watcher) {
                    console.log(event)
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

    async function processInitialize(pageData, options) {
        const { uuid, slug } = pageData;
        if (!slug && !uuid) {
            throw "page is missing uuid or slug as identifier"
        }
        const pageCurrent = uuid ? await database.page.data.get(uuid) : await database.page.data.getBySlug(slug);
        const pageUpdated = pageCurrent ?? pageData;
        if (!pageUpdated.uuid) {
            pageUpdated.uuid = shared.uuid.create();
        }
        if (!pageUpdated.slug) {
            throw "page is missing slug"
        }
        if (options?.file) {
            for (const property of ["html", "css", "js"]) {
                if (!options.file[property]) {
                    continue
                }
                pageUpdated[property] = await fs.readFile(options.file[property], { encoding: "utf-8" }) ?? null;
            }
        }
        if (pageCurrent) {
            const updated = ["html", "css", "js", "description"].some(function (item) {
                return pageCurrent[item] !== pageData[item]
            });
            if (!updated) {
                return
            }
            await database.page.data.update({
                ...pageCurrent,
                ...pageData
            });
            await database.resource_has_resource.all.updateExtendableResources("page", pageUpdated, database.page.shared.extendableResources);

            await core.cache.core.updateResource("page", pageUpdated.uuid);
        } else {
            await database.page.data.create(pageUpdated);
            await core.cache.core.addResource("page", pageUpdated.uuid);
        }
        await locale.dictionary.indexSite("page", pageUpdated);
        for (const resource of ["locale", "navigation"]) {
            await core.cache.core.initializeResource(resource)
        }
        await core.cache.session.rebuild();
        return core.cache.core.getResourceByKey("page", "uuid", pageUpdated.uuid);
    }
}