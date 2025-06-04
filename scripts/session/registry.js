import { clearBySession as clearCacheSession } from "../core/cache/session.js";
import * as core from "../core/index.js";

/** @type {Map<import("@hubsome/types").SessionId, ResourceRegistryDataset>} */
const resourceRegistry = new Map();
import { clearBySessionId } from "../database/guest/data.js";
const database = {
    guest: {
        data: {
            clearBySessionId
        }
    }
};

/**
 * @typedef {object} ResourceRegistryTargetDataset
 * @property {import("@hubsome/types").ResourceIdentifier} resource
 * @property {import("@hubsome/types").ResourceUUID} uuid
 */

/**
 * @typedef {object} ResourceRegistryDataset
 * @property {ResourceRegistryTargetDataset | null} frontend
 * @property {ResourceRegistryTargetDataset | null} backend
 * @property {ResourceRegistryTargetDataset | null} api
 */

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @returns {ResourceRegistryDataset}
 */
function register(sessionId, resource, resourceUuid) {
    try {
        let dataset = resourceRegistry.get(sessionId);
        if (!dataset) {
            dataset = {
                frontend: null,
                backend: null,
                api: null
            };
            resourceRegistry.set(sessionId, dataset);
        }
        switch (resource) {
            case "member":
            case "guest":
                dataset.frontend = {
                    resource: resource,
                    uuid: resourceUuid
                };
                break;
            case "user":
                dataset.backend = {
                    resource: resource,
                    uuid: resourceUuid
                };
                break;
            case "api":
                dataset.api = {
                    resource: resource,
                    uuid: resourceUuid
                };
                break;
        }
        resourceRegistry.set(sessionId, dataset);
        return dataset;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {import("@hubsome/types").Environment} target
 * @returns {ResourceRegistryTargetDataset | null}
 */
function getIssuer(sessionId, target) {
    try {
        const dataset = resourceRegistry.get(sessionId);
        if (!dataset) {
            return null;
        }
        if (target) {
            return dataset[target];
        }
        return dataset.frontend;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").SessionData} sessionObject
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {import("@hubsome/types").Environment} target
 * @returns {Promise<import("@hubsome/types").SessionData>} the modified session data object
 */
async function registerIssuer(sessionObject, resource, resourceUuid, target) {
    try {
        if (!sessionObject.issuer) {
            sessionObject.issuer = {};
        }
        sessionObject.issuer[target] = {
            resource: resource,
            uuid: resourceUuid
        };
        sessionObject[resource] = {
            uuid: resourceUuid
        };
        if (!["api", "guest"].includes(resource)) {
            return await registerSignin(sessionObject, resource);
        }
        return sessionObject;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").SessionData} sessionObject
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @returns {Promise<import("@hubsome/types").SessionData>}
 */
async function registerSignin(sessionObject, resource) {
    try {
        let target;
        switch (resource) {
            case "member":
                target = "frontend";
                break;
            case "user":
                target = "backend";
                break;
            case "api":
                target = "api";
                break;
            default:
                throw `invalid resource ${resource} provided`;
        }
        if (!sessionObject.signin) {
            sessionObject.signin = {};
        }
        sessionObject.signin[target] = true;
        if (target === "frontend" && "guest" in sessionObject) {
            await database.guest.data.clearBySessionId(sessionObject.id);
            delete sessionObject.guest;
        }
        return sessionObject;
    } catch (error) {
        throw error;
    }
}

/**
 * removes a session from the session registry and destroys the session object
 * @param {import("@hubsome/types").HTTPRequest} req
 * @returns {Promise<void>}
 */
async function deregister(req) {
    return new Promise(function (resolve, reject) {
        try {
            if (!req.session.signin) {
                throw "no signed in resource in session";
            }
            if (!req.session.issuer) {
                throw "can not detect session issuer";
            }
            /** @type {import("@hubsome/types").Setting} */
            const setting = core.cache.core.get("setting");
            const regexBackend = new RegExp(`/${setting.core.link.backend.namespace}`, "gm");
            const target =
                req.headers.referer &&
                regexBackend.test(req.headers.referer) === true
                    ? "backend"
                    : "frontend";
            delete req.session.signin[target];
            delete req.session.issuer[target];
            const registryData = resourceRegistry.get(req.sessionID);
            if (!registryData) {
                throw `session id ${req.sessionID} not found in the session registry`;
            }
            registryData[target] = null;
            resourceRegistry.set(req.sessionID, registryData);
            switch (target) {
                case "frontend":
                    clearCacheSession(req.sessionID);
                    break;
            }
            if (Object.keys(req.session.signin).length === 0) {
                resourceRegistry.delete(req.sessionID);
                req.session.destroy(function (error) {
                    if (error) {
                        throw error;
                    }
                    resolve();
                });
            }
        } catch (error) {
            reject(error);
        }
    });
}

/**
 * gets an array containing all session ids where the resource is signed in
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @returns {import("@hubsome/types").SessionId[]}
 */
function getSessionIdsByResource(resourceUuid) {
    try {
        const sessionIds = [];
        for (const [sessionId, resourceData] of resourceRegistry.entries()) {
            for (const target in resourceData) {
                if (resourceData[target]?.uuid === resourceUuid) {
                    sessionIds.push(sessionId);
                }
            }
        }
        if (sessionIds.length === 0) {
            throw `no session id for resource uuid ${resourceUuid} found`;
        }
        return sessionIds;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @returns {ResourceRegistryDataset}
 */
function getResourceBySessionId(sessionId) {
    try {
        const registryData = resourceRegistry.get(sessionId);
        if (!registryData) {
            throw `sessionId ${sessionId} not found`;
        }
        return registryData;
    } catch (error) {
        throw error;
    }
}

export {
    register,
    deregister,
    registerIssuer,
    getIssuer,
    getSessionIdsByResource,
    getResourceBySessionId
};
