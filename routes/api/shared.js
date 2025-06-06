import * as core from "../../scripts/core/index.js";
import * as extension from "../../scripts/extension/index.js";
import hook from "../../scripts/hook/index.js";

/**
 * gets a string representing the execution time in ms with an accuracy of two digits
 * @returns {string} the time string
 */
function getExecutionTime(referenceTimestamp) {
    return `${(performance.now() - referenceTimestamp).toFixed(2)} ms`;
}

/**
 *
 * @param {import("@hubsome/types").API} apiData
 * @param {object} resourceData
 */
function filterInternalProperty(apiData, resourceData) {
    if (!resourceData) {
        return;
    }
    // properties that are not part of the database structure but are created from core scripts
    const internalProperty = [
        "id",
        "_resource",
        "field",
        "updated_by",
        "created_by"
    ];
    for (const property of internalProperty) {
        if (property in resourceData === false) {
            continue;
        }
        delete resourceData[property];
    }
    if (!apiData.config.property.exclude) {
        return;
    }
    filterKeys(resourceData);

    /**
     *
     * @param {object} item
     * @returns
     */
    function filterKeys(item) {
        if (typeof item !== "object") {
            return;
        }
        for (const property in item) {
            if (
                apiData.config.property.exclude.some(
                    function (internalPropertyItem) {
                        return (
                            internalPropertyItem == property ||
                            internalProperty.some(function (item) {
                                return item == property;
                            })
                        );
                    }
                )
            ) {
                delete item[property];
            } else {
                if (typeof item[property] !== "object") {
                    continue;
                }
                filterInternalProperty(apiData, item[property]);
            }
        }
    }
}

/**
 *
 * @param {object} resourceData
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {object} options
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {import("@hubsome/types").Environment} target
 * @returns {Promise<object>} the extended resource dataset
 */
async function extendExtensionData(
    resourceData,
    resource,
    options,
    sessionId,
    target
) {
    try {
        const cacheExtension = core.cache.core.get("extension");
        for (const extensionItem of cacheExtension) {
            try {
                if (
                    !extensionItem.config.setting?.core?.api?.extend?.[resource]
                ) {
                    throw "no methods available";
                }
                const extensionObject = await extension.get(extensionItem.code);
                const contextExtension = await core.context.extension.get(
                    extensionItem.code,
                    sessionId
                );
                for (const extendItem of extensionItem.config.setting.core.api
                    .extend[resource]) {
                    try {
                        if (extendItem.async) {
                            resourceData[extendItem.id] = await extensionObject[
                                extendItem.callback
                            ](
                                options,
                                core.cache.session.get(
                                    sessionId,
                                    target ?? "frontend"
                                ),
                                contextExtension
                            );
                        } else {
                            resourceData[extendItem.id] = extensionObject[
                                extendItem.callback
                            ](
                                options,
                                core.cache.session.get(
                                    sessionId,
                                    target ?? "frontend"
                                ),
                                contextExtension
                            );
                        }
                        if (
                            extendItem.property?.exclude &&
                            Array.isArray(extendItem.property.exclude)
                        ) {
                            for (const excludeItem of extendItem.property
                                .exclude) {
                                if (
                                    excludeItem in resourceData[extendItem.id]
                                ) {
                                    delete resourceData[extendItem.id][
                                        excludeItem
                                    ];
                                }
                            }
                        }
                    } catch (error) {
                        resourceData[extendItem.id] = null;
                    }
                }
            } catch (error) {}
        }
        return true;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").HTTPRequest} req
 * @param {import("express").Response} res
 */
async function registerExtensionData(req, res) {
    try {
        const { endpoint, action } = req.params;
        const options =
            req.method === "POST"
                ? {
                      ...req.body,
                      ...req.query
                  }
                : req.query;
        const result = await hook["api/route/registered"](
            res.locals.session.api?.uuid,
            endpoint,
            action,
            options,
            req.method.toLowerCase(),
            true
        );
        return sendResponse(req, res, result)
    } catch (error) {
        res.json({
            status: "error",
            time: getExecutionTime(res.locals.execution_start),
            error
        });
    }
}

/**
 * sends the respond of an API route to the requesting client  
 * applies global modifactions such as filtering, if provided via reserverd \@keywords
 * @param {import("express").Request} req
 * @param {import("express").Response} res 
 * @param {*} data 
 * @param {object} [options]
 * @param {number} [options.execution_start] overwrite the execution start in res.locals.execution_start from custom metrics
 */
function sendResponse(req, res, data, options) {
    try {
        const result = hook["api/route/process-result"](data, req.query, options?.execution_start ?? res.locals.execution_start);
        return res.json(result)
    } catch(error) {
        console.log(error)
    }
}

export {
    getExecutionTime,
    extendExtensionData,
    filterInternalProperty,
    registerExtensionData,
    sendResponse
};
