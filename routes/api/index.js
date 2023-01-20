// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
import fs from "fs";
import path from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as config from "../../config.js";
import * as shared from "../../scripts/shared/index.js";
import * as core from "../../scripts/core/index.js";
import * as extension from "../../scripts/extension/index.js";

router.get("/:resource/:identifier?", async function (req, res) {
    // get the current timestamp for calculating the execution time
    const executionStart = performance.now();
    try {
        // ----------
        // permissions
        // ----------
        // verify that the request is authorized
        if ("token" in req.query === false) {
            throw "no api token provided"
        }
        const token = req.query.token;
        const locale = "locale" in req.query ? req.query.locale : null;
        await database.token.data.verify(token);
        const tokenData = await database.token.data.getByToken(token);
        const identifier = req.params.identifier ? req.params.identifier : null;
        // get the api rights linked to the request token
        const apiData = await database.api.data.get(tokenData.resource_uuid);
        // write a record to the database for statistics
        await database.event.data.create("api", apiData.uuid, "request");
        // make sure that the api access is not marked as suspended/inactive
        if (apiData.active == true) {
            const apiConfig = apiData.config;
            if (apiConfig.access.permission.read == true) {
                // ----------
                // request data
                // ----------
                // make sure that a resource (e.g. a resource) was specified
                if (req.params.resource) {
                    // get the resource as string
                    const resource = req.params.resource;
                    // evaluate wether the token was given the necessary permissions in the backend
                    if (apiConfig.resource[resource].active == true) {
                        // initialize the variable that will hold the data of all or a specific resource item(s)
                        let resourceData = [];
                        // check if an identifier (uuid, code, name) was provided in the request
                        if (identifier !== null) {
                            let articleData = null;
                            let index = null;
                            switch (resource) {
                                case "article":
                                    const coreCacheArticle = core.cache.core.get("article");
                                    if (shared.uuid.verify(identifier) === true) {
                                        index = coreCacheArticle.findIndex(function(item) {
                                            return item.uuid === identifier
                                        })
                                        if (index === -1) {
                                            throw "article not found"
                                        }
                                        articleData = coreCacheArticle[index]
                                    } else {
                                        index = coreCacheArticle.findIndex(function(item) {
                                            return item.reference_number === identifier
                                        })
                                        if (index === -1) {
                                            throw "article not found"
                                        }
                                        articleData = coreCacheArticle[index]
                                    }
                                    resourceData.push(articleData);
                                    break;
                            }
                        } else {
                            throw "no identifier provided"
                        }
                        await extendExtensionData(resourceData, resource);
                        filterInternalProperty(resourceData);
                        // write a record to the database for statistics
                        await database.event.data.create("api", apiData.uuid, "request_success");
                        // send the request result
                        res.json({
                            status: "success",
                            time: getExecutionTime(),
                            data: resourceData
                        })
                    } else {
                        // write a record to the database for statistics
                        await database.event.data.create("api", apiData.uuid, "request_error-permission");
                        throw "permission to resource '" + resource + "' denied";
                    }
                } else {
                    // write a record to the database for statistics
                    await database.event.data.create("api", apiData.uuid, "request_error-invalid");
                    throw "no resource specified";
                }
            } else {
                // write a record to the database for statistics
                await database.event.data.create("api", apiData.uuid, "request_error-permission");
                throw "permission for method 'read' denied";
            }
        } else {
            // write a record to the database for statistics
            await database.event.data.create("api", apiData.uuid, "request_error-inactive");
            // api access is not marked as "active"
            // hand an error message to the global error
            throw "token suspended"
        }

        // ----------
        // shared function for cleaning up properties only for app internal use
        // ----------
        function filterInternalProperty(resourceData) {
            // properties that are not part of the database structure but are created from core scripts
            const internalProperty = ["custom"];
            // properties to be deleted if present
            if (Array.isArray(resourceData)) {
                resourceData.forEach(function (item) {
                    filterKeys(item)
                })
            }
            // iterate 
            function filterKeys(item) {
                if (typeof item == "object") {
                    for (let property in item) {
                        if (apiData.config.property.exclude !== null && apiData.config.property.exclude.some(function (internalPropertyItem) {
                            return internalPropertyItem == property || internalProperty.some(function (item) {
                                return item == property
                            })
                        })) {
                            delete item[property]
                        } else {
                            if (typeof item[property] == "object") {
                                filterInternalProperty(item[property])
                                filterKeys(item[property])
                            }
                        }
                    }
                }
            }
        }

        process.on("unhandledRejection", function (reason, promise) {
            console.log(`unhandled rejection at ${promise} with reason ${reason}`)
        })

        /**
         * @param {object} resourceData the object containing the already fetched resource data that will be extended with the extension data
         * @param {string} resource the resource that is requested, e.g. "article"
         * @returns the extended resourceData object
         */
        function extendExtensionData(resourceData, resource) {
            return new Promise(async function (resolve, reject) {
                try {
                    // const activeThemeData = await database.theme.data.getActive();
                    // const activeThemeFileData = await database.file.data.get(activeThemeData.file_uuid);
                    // const themePath = path.join(config.app.root, activeThemeData.path);
                    const cacheExtension = core.cache.core.get("extension");
                    for (const extensionItem of cacheExtension) {
                        try {
                            if ("setting" in extensionItem.config && "core" in extensionItem.config.setting && "api" in extensionItem.config.setting.core && resource in extensionItem.config.setting.core.api && "extend" in extensionItem.config.setting.core.api[resource]) {
                                const extensionObject = await extension.get(extensionItem.code);
                                const extensionContext = await extension.getContext(extensionItem.code);
                                let extensionData;
                                switch (resource) {
                                    case "article":
                                        extensionData = {
                                            reference_number: identifier,
                                            locale: locale
                                        }
                                        break;
                                }
                                for (const resourceDataItem of resourceData) {
                                    for (const extendItem of extensionItem.config.setting.core.api[resource].extend) {
                                        try {
                                            if (extendItem.async == true) {
                                                resourceDataItem[extendItem.id] = await extensionObject[extendItem.method](extensionData, extensionContext);
                                            } else {
                                                resourceDataItem[extendItem.id] = extensionObject[extendItem.method](extensionData, extensionContext)
                                            }
                                            if ("property" in extendItem && extendItem.property.exclude !== null && Array.isArray(extendItem.property.exclude)) {
                                                for (const excludeItem of extendItem.property.exclude) {
                                                    if (excludeItem in resourceDataItem[extendItem.id]) {
                                                        delete resourceDataItem[extendItem.id][excludeItem]
                                                    }                                                    
                                                }
                                            }
                                        } catch (error) {
                                            resourceDataItem[extendItem.id] = null;
                                            // throw error
                                        }                                        
                                    }
                                }
                            } else {
                                throw "no methods available"
                            }
                        } catch (error) {
                            console.log(`[api/extension] error at extendExtensionData for extension ${extensionItem}: ${error}`)
                        }
                    }
                    resolve()
                } catch (error) {
                    reject(error)
                }
            })
        }
    } catch (error) {
        // handling of global error
        res.json({
            status: "error",
            time: getExecutionTime(),
            error: error
        })
    }
    /**
     * 
     * @returns a string representing the execution time in ms with an accuracy of two digits
     */
    function getExecutionTime() {
        return `${(performance.now() - executionStart).toFixed(2)} ms`
    }
});



export default router;
