import * as database from "../database/index.js";
import { cache as cacheCore } from "../core/cache/core.js";

function index() {
    return new Promise(async function(resolve, reject) {
        try {
            await database.locale.data.updateLanguageAvailable();
            // pages
            const pageAll = cacheCore.get("page");
            if (pageAll !== null) {
                await Promise.all(pageAll.map(async function(pageItem) {
                    if (pageItem.html !== null || pageItem.html !== "") {
                        const term = extractTermFromHtml(pageItem.html);
                        await Promise.all(term.map(async function(termItem) {
                            const existingLocale = await database.locale.data.getByResourceAndLocale("page", pageItem.uuid, "de", termItem);
                            if (existingLocale === null) {
                                await database.locale.data.create(null, "page", pageItem.uuid, "de", termItem)
                            }
                        }))
                    }
                }))                
            }
            resolve()
        } catch(error) {
            reject(error)
        }
    })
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