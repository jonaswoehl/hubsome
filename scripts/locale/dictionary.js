import * as database from "../database/index.js";
import { cache as cacheCore } from "../core/cache/core.js";

function index() {
    return new Promise(async function(resolve, reject) {
        try {
            await database.locale.data.updateLanguageAvailable();
            // pages
            const pageAll = cacheCore.get("page");
            const fieldAll = cacheCore.get("field");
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
                        for (const field of fieldAll) {
                            if (field.localize == true && field.resource === "page" && pageItem[field.code] !== null && pageItem[field.code] !== "") {
                                const existingLocale = await database.locale.data.getByResourceAndLocale("page", pageItem.uuid, field.code, "de", pageItem[field.code]);
                                if (existingLocale === null) {
                                    await database.locale.data.create(null, "page", pageItem.uuid, field.code, "de", termItem)
                                }  
                            }
                        }                        
                    };   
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