import * as core from "../../scripts/core/index.js";
import * as extension from "../../scripts/extension/index.js";
import hook from "../../scripts/hook/index.js";

/**
 * 
 * @returns a string representing the execution time in ms with an accuracy of two digits
 */
function getExecutionTime(referenceTimestamp) {
    return `${(performance.now() - referenceTimestamp).toFixed(2)} ms`
}

/**
 * 
 * @param {*} apiData 
 * @param {*} resourceData 
 * @returns 
 */
function filterInternalProperty(apiData, resourceData) {
    if (!resourceData) {
        return
    }
    // properties that are not part of the database structure but are created from core scripts
    const internalProperty = ["id", "_resource", "field", "updated_by", "created_by"];
    for (const property of internalProperty) {
        if (property in resourceData === false) {
            continue
        }
        delete resourceData[property]
    }
    if (!apiData.config.property.exclude) {
        return true
    }
    filterKeys(resourceData);
    function filterKeys(item) {
        if (typeof item !== "object") {
            return
        }
        for (const property in item) {
            if (apiData.config.property.exclude.some(function (internalPropertyItem) {
                return internalPropertyItem == property || internalProperty.some(function (item) {
                    return item == property
                })
            })) {
                delete item[property]
            } else {
                if (typeof item[property] !== "object") {
                    continue
                }
                filterInternalProperty(apiData, item[property]);
            }
        }
    }
}

/**
 * 
 * @param {*} resourceData 
 * @param {*} resource 
 * @param {*} options 
 * @param {*} sessionId 
 * @returns 
 */
async function extendExtensionData(resourceData, resource, options, sessionId, target) {
    try {
        const cacheExtension = core.cache.core.get("extension");
        for (const extensionItem of cacheExtension) {
            try {
                if (extensionItem.config.setting?.core?.api?.extend?.[resource]) {
                    const extensionObject = await extension.get(extensionItem.code);
                    const contextExtension = await core.context.extension.get(extensionItem.code, sessionId);
                    for (const extendItem of extensionItem.config.setting.core.api.extend[resource]) {
                        const t0 = performance.now()
                        try {
                            if (extendItem.async) {
                                resourceData[extendItem.id] = await extensionObject[extendItem.method](options, core.cache.session.get(sessionId, target ?? "frontend"), contextExtension);
                            } else {
                                resourceData[extendItem.id] = extensionObject[extendItem.method](options, core.cache.session.get(sessionId, target ?? "frontend"), contextExtension);
                            }
                            if (extendItem.property?.exclude && Array.isArray(extendItem.property.exclude)) {
                                for (const excludeItem of extendItem.property.exclude) {
                                    if (excludeItem in resourceData[extendItem.id]) {
                                        delete resourceData[extendItem.id][excludeItem]
                                    }
                                }
                            }
                        } catch (error) {
                            console.log(error)
                            resourceData[extendItem.id] = null;
                        }
                        console.log(`[routes/api][extendExtensionData] executed extension ${extendItem.id} in ${performance.now() - t0} ms`)
                    }
                } else {
                    throw "no methods available"
                }
            } catch (error) {
                console.log(error)
            }
        }
        return true
    } catch (error) {
        throw error
    }
}

async function registerExtensionData(req, res, next) {
    try {
        const { 
            endpoint, 
            method: identifier 
        } = req.params;
        const result = await hook["api/route/registered"](res.locals.session.api.uuid, endpoint, identifier, req.query, true);
        return res.json({
            status: "success",
            data: result
        })
    } catch(error) {
        res.json({
            status: "error",
            time: res.locals.session.api.shared.getExecutionTime(res.locals.execution_start),
            error: error
        })
    }
}

export { 
    getExecutionTime, 
    extendExtensionData, 
    filterInternalProperty, 
    registerExtensionData 
}