import { clearBySession as clearCacheSession } from "../core/cache/session.js";
const resourceRegistry = new Map();
import { clearBySessionId } from "../database/guest/data.js";
const database = {
    guest: {
        data: {
            clearBySessionId
        }
    }
}

/**
 * 
 * @param { string } sessionId 
 * @param { string } resource 
 * @param { string } resourceUuid
 */
function register(sessionId, resource, resourceUuid) {
    try {
        if (!resourceRegistry.has(sessionId)) {
            resourceRegistry.set(sessionId, {
                frontend: null,
                backend: null,
                api: null
            })
        }
        const dataset = resourceRegistry.get(sessionId);
        switch (resource) {
            case "advisor":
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
                }
                break;
        }
        resourceRegistry.set(sessionId, dataset);
        return dataset
    } catch (error) {
        throw error
    }
}

function getIssuer(sessionId, target) {
    try {
        if (!resourceRegistry.has(sessionId)) {
            return null
        }
        const dataset = resourceRegistry.get(sessionId);
        if (target) {
            return dataset[target]
        }
        return dataset.frontend
    } catch(error) {
        throw error
    }
}

/**
 * 
 * @param { object } sessionObject the object that stores all relevant session information, e.g. req.session or sessionCache.session 
 * @param { string } resource 
 * @param { string } resourceUuid
 * @param { string } target frontend or backend
 */
async function registerIssuer(sessionObject, resource, resourceUuid, target) {
    try {
        if (!sessionObject.issuer) {
            sessionObject.issuer = {}
        }
        sessionObject.issuer[target] = {
            resource: resource,
            uuid: resourceUuid
        }
        sessionObject[resource] = {
            uuid: resourceUuid
        };
        if (!["api", "guest"].includes(resource)) {
            return await registerSignin(sessionObject, resource)
        }
        return sessionObject
    } catch(error) {
        throw error
    }
}

/**
 * 
 * @param { object } req 
 * @param { string } resource 
 */
async function registerSignin(sessionObject, resource) {
    try {
        let target;
        switch (resource) {
            case "member":
            case "advisor":
                target = "frontend";
                break;
            case "user":
                target = "backend";
                break;
            case "api":
                target = "api";
                break;
        }
        if ("signin" in sessionObject === false) {
            sessionObject.signin = {}
        };
        sessionObject.signin[target] = true;
        if ("guest" in sessionObject) {
            await database.guest.data.clearBySessionId(sessionObject.id);
            delete sessionObject.guest;
        };
        return sessionObject
    } catch(error) {
        throw error
    }
}

/**
 * 
 * @param { object } req
 */
function deregister(req) {
    try {
        if ("signin" in req.session === false) {
            throw "no signed in resource in session"
        }
        const regexBackend = /\/backend/gm;
        const target = regexBackend.test(req.headers.referer) === true ? "backend" : "frontend";
        delete req.session.signin[target];
        delete req.session.issuer[target];
        const registryData = resourceRegistry.get(req.sessionID);
        registryData[target] = null;
        resourceRegistry.set(req.sessionID, registryData);
        switch (target) {
            case "frontend":
                clearCacheSession(req.sessionID);
                break;
        };
        if (Object.keys(req.session.signin).length === 0) {
            resourceRegistry.delete(req.sessionID);
            req.session.destroy();
        }
    } catch (error) {
        throw error
    }
}

/**
 * 
 * @param { string } resourceUuid 
 * @returns an array containing all session ids where the resource is signed in
 */
function getSessionIdsByResource(resourceUuid) {
    try {
        const sessionIds = [];
        for (const [ sessionId, resourceData ] of resourceRegistry.entries()) {
            for (const target in resourceData) {
                if (resourceData[target]?.uuid === resourceUuid) {
                    sessionIds.push(sessionId)
                }
            }
        }
        if (sessionIds.length > 0) {
            return sessionIds
        }
        throw `no session id for resource uuid ${resourceUuid} found`
    } catch(error) {
        throw error
    }
}

/**
 * 
 * @param { string } sessionId 
 * @returns an object containing the resoruce and its uuid
 */
function getResourceBySessionId(sessionId) {
    try {
        if (resourceRegistry.has(sessionId) === false) {
            throw `sessionId ${sessionId} not found`
        }
        return resourceRegistry.get(sessionId)
    } catch(error) {
        throw error
    }
}

export { 
    register, 
    deregister, 
    registerIssuer, 
    getIssuer, 
    getSessionIdsByResource, 
    getResourceBySessionId 
}