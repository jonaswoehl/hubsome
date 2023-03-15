import * as database from "../database/index.js";
import * as core from "../core/index.js";
import * as shared from "./shared.js";
const locale = {
    shared: shared
}

function index() {
    return new Promise(async function(resolve, reject) {
        try {
            await database.locale.data.updateLanguageAvailable();
            // pages
            const pageAll = core.cache.core.get("page");
            const fieldAll = core.cache.core.get("field");
            if (pageAll !== null) {
                await Promise.all(pageAll.map(async function(pageItem) {
                    // html
                    if (pageItem.html !== null && pageItem.html !== "") {
                        const term = extractTermFromHtml(pageItem.html);
                        for (const termItem of term) {
                            const existingLocale = await database.locale.data.getByResourceAndLocale("page", pageItem.uuid, "html", "de", termItem);
                            if (existingLocale === null) {
                                await database.locale.data.create(null, "page", pageItem.uuid, "html", "de", termItem)
                            }
                        }
                    };
                    // fields
                    if (fieldAll !== null) {
                        await localizeFields(fieldAll, "page", pageItem)
                    };
                }))
            }

            const articleAll = core.cache.core.get("article", false);
            if (articleAll !== null) {
                for (const article of articleAll) {
                    if (article.parent !== null) {
                        continue
                    }
                    const propertyToLocalize = ["description"];
                    for (const property of propertyToLocalize) {
                        if (article[property] !== null && article[property] !== "") {
                            const term = extractTermFromHtml(article[property]);
                            for (const termItem of term) {
                                const existingLocale = await database.locale.data.getByResourceAndLocale("article", article.uuid, property, "de", termItem);
                                if (existingLocale !== null) {
                                    continue
                                }
                                await database.locale.data.create(null, "article", article.uuid, property, "de", termItem)
                            }
                        }
                    }
                    await localizeFields(fieldAll, "article", article)
                }
            }
            resolve()
        } catch(error) {
            reject(error)
        }
    })
}

async function localizeFields(fieldAll, resource, resourceData) {
    const localizeFields = locale.shared.getLocalizeFields(fieldAll, resource);
    for (const field of localizeFields) {
        if (resourceData[field] !== null && resourceData[field] !== "") {
            const existingLocale = await database.locale.data.getByResourceAndLocale(resource, resourceData.uuid, field, "de", resourceData[field]);
            if (existingLocale === null) {
                await database.locale.data.create(null, resource, resourceData.uuid, field, "de", resourceData[field])
            }
        }
    }
}

function extractTermFromHtml(html) {
    const elements = html.split(/<.*?>|{{.*?}}/gm);
    const filtered = elements.filter(function(item) {
        const regex = /[A-Z|a-z]/gm
        return regex.test(item)
    })
    return filtered.map(function(item) {
        return item.replaceAll(/^[\n|\t|\s]*/gm, "")
    })
}

export {index}