// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as core from "../../scripts/core/index.js";
import * as extension from "../../scripts/extension/index.js";
import * as locale from "../../scripts/locale/index.js";

import cors from "cors";

router.use(cors())

// ----------
// permissions
// ----------
// verify that the request is authorized
router.get("/:resource?/*", async function(req, res, next) {
    // get the current timestamp for calculating the execution time
    const executionStart = performance.now();
    try {
        if ("authorization" in req.headers === false) {
            throw "no authorization header provided"
        }
        if (req.headers.authorization.split(" ")[0] !== "Bearer") {
            throw "token must be provided as Bearer"
        }
        if (req.params.resource === undefined) {
            throw "no resource provided"
        }
        const token = req.headers.authorization.split(" ")[1];
        try {
            await database.token.data.verify(token, "api");
        } catch(error) {
            throw new shared.status.Status(403)
        }
        const tokenData = await database.token.data.getByToken(token);
        // get the api rights linked to the request token
        const apiData = await database.api.data.get(tokenData.resource_uuid);
        if (apiData.active === false) {
            // write a record to the database for statistics
            await database.event.data.create("api", apiData.uuid, "request_error-inactive");
            // api access is not marked as "active"
            // hand an error message to the global error
            throw "token suspended"
        }
        if (apiData.config.access.permission.read === false) {
            // write a record to the database for statistics
            await database.event.data.create("api", apiData.uuid, "request_error-permission");
            throw "permission for method 'read' denied";
        }
        // evaluate wether the token was given the necessary permissions in the backend
        if (apiData.config.resource[req.params.resource].active === false) {
            // write a record to the database for statistics
            await database.event.data.create("api", apiData.uuid, "request_error-permission");
            throw `permission to resource ${req.params.resource} denied`;
        }
        res.locals.api = apiData;
        // write a record to the database for statistics
        database.event.data.create("api", apiData.uuid, "request");
        console.log(`api validated after ${performance.now() - executionStart} ms`)
        next();
    } catch(error) {
        // handling of global error
        res.json({
            status: "error",
            time: getExecutionTime(executionStart),
            error: error
        })
    }
})

router.get("/:resource/:identifier?", async function (req, res) {
    // get the current timestamp for calculating the execution time
    const executionStart = performance.now();
    try {
        // ----------
        // permissions
        // ----------
        const localeRequest = "locale" in req.query ? req.query.locale : null;
        if (localeRequest !== null && await locale.request.isLocaleSupported(localeRequest) === false) {
            throw "locale is not supported"
        }
        const identifier = req.params.identifier ? req.params.identifier : null;
        console.log(`[routes/api] locale checked after ${performance.now() - executionStart} ms`)
        // ----------
        // request data
        // ----------
        // make sure that a resource (e.g. a resource) was specified
        if (req.params.resource) {
            // get the resource as string
            const resource = req.params.resource;
            // initialize the variable that will hold the data of all or a specific resource item(s)
            let resourceData = null;
            // check if an identifier (uuid, code, name) was provided in the request
            if (identifier !== null) {
                let articleData = null;
                let index = null;
                const t0 = performance.now();
                switch (resource) {
                    case "article":
                        if (shared.uuid.verify(identifier) === true) {
                            resourceData = core.cache.core.getResource("article", "uuid", identifier);
                        } else {
                            resourceData = core.cache.core.getResource("article", "reference_number", identifier)
                        }
                        // resourceData.push(articleData);
                        break;
                }
                console.log(`[routes/api] it took ${performance.now() - t0} ms to find the corresponding resource`)
            } else {
                throw "no identifier provided"
            }
            const t0 = performance.now()
            resourceData = Object.assign({}, resourceData);
            console.log(`[routes/api] cloned resource in ${performance.now() - t0} ms`)
            if (await locale.request.isLocaleSupported(localeRequest)) {
                await locale.localize.resource(resourceData, resource, localeRequest)
            }
            const t2 = performance.now();
            await extendExtensionData(resourceData, resource);
            console.log(`[routes/api][extendExtensionData] extending all extensions took ${performance.now() - t2} ms`)
            const t1 = performance.now();
            filterInternalProperty(resourceData);
            console.log(`[routes/api][filterInternalProperty] done after ${performance.now() - t1} ms`)
            // write a record to the database for statistics
            database.event.data.create("api", res.locals.api.uuid, "request_success");
            // send the request result
            res.json({
                status: "success",
                time: getExecutionTime(executionStart),
                data: resourceData
            })
        } else {
            // write a record to the database for statistics
            database.event.data.create("api", res.locals.api.uuid, "request_error-invalid");
            throw "no resource specified";
        }
        // ----------
        // shared function for cleaning up properties only for app internal use
        // ----------
        function filterInternalProperty(resourceData) {
            if (resourceData === null) {
                return
            }
            // properties that are not part of the database structure but are created from core scripts
            const internalProperty = ["custom"];
            for (const property of internalProperty) {
                if (property in resourceData === false) {
                    continue
                }
                delete resourceData[property]
            }
            if (res.locals.api.config.property.exclude === null) {
                return true
            }
            filterKeys(resourceData);
            function filterKeys(item) {
                if (typeof item !== "object") {
                    return
                }
                for (const property in item) {
                    if (res.locals.api.config.property.exclude.some(function (internalPropertyItem) {
                        return internalPropertyItem == property || internalProperty.some(function (item) {
                            return item == property
                        })
                    })) {
                        delete item[property]
                    } else {
                        if (typeof item[property] !== "object") {
                            continue
                        }
                        filterInternalProperty(item[property]);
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
        async function extendExtensionData(resourceData, resource) {
            try {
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
                                        locale: localeRequest
                                    }
                                    break;
                            }
                            for (const extendItem of extensionItem.config.setting.core.api[resource].extend) {
                                const t0 = performance.now()
                                try {
                                    if (extendItem.async == true) {
                                        resourceData[extendItem.id] = await extensionObject[extendItem.method](extensionData, extensionContext);
                                    } else {
                                        resourceData[extendItem.id] = extensionObject[extendItem.method](extensionData, extensionContext)
                                    }
                                    if ("property" in extendItem && extendItem.property.exclude !== null && Array.isArray(extendItem.property.exclude)) {
                                        for (const excludeItem of extendItem.property.exclude) {
                                            if (excludeItem in resourceData[extendItem.id]) {
                                                delete resourceData[extendItem.id][excludeItem]
                                            }
                                        }
                                    }
                                } catch (error) {
                                    resourceData[extendItem.id] = null;
                                    // throw error
                                }
                                console.log(`[routes/api][extendExtensionData] executed extension ${extendItem.id} in ${performance.now() - t0} ms`)
                            }
                        } else {
                            throw "no methods available"
                        }
                    } catch (error) {
                        // console.log(`[api/extension] error at extendExtensionData for extension ${extensionItem.code}: ${error}`)
                    }
                }
                return true
            } catch (error) {
                throw error
            }
        }
    } catch (error) {
        console.log(error)
        // handling of global error
        res.json({
            status: "error",
            time: getExecutionTime(executionStart),
            error: error
        })
    }
});

/**
 * 
 * @returns a string representing the execution time in ms with an accuracy of two digits
 */
    function getExecutionTime(referenceTimestamp) {
        return `${(performance.now() - referenceTimestamp).toFixed(2)} ms`
    }


export default router;
