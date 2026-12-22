import type {
    BrowserEnvironment,
    Environment,
    HTTPRequest,
    ResourceIdentifier,
    ResourceUUID,
    SessionDataRaw,
    SessionId,
    SessionIssuer,
    Setting
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

import { getSessionSlot, isMemberTemplate } from "./member-template.js";

const resourceRegistry: Map<SessionId, ResourceRegistryDataset> = new Map();

type ResourceRegistryDataset = {
    frontend: ResourceRegistryTargetDataset | null;
    backend: ResourceRegistryTargetDataset | null;
    api: ResourceRegistryTargetDataset | null;
};

type ResourceRegistryTargetDataset = {
    /** for a custom resource built on the member template this is its own code, not `member` */
    resource: SessionIssuer;
    uuid: ResourceUUID;
};

export function register(
    sessionId: SessionId,
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): ResourceRegistryDataset {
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
        default:
            if (isMemberTemplate(resource)) {
                dataset.frontend = {
                    resource: resource as SessionIssuer,
                    uuid: resourceUuid
                };
            }
            break;
    }
    resourceRegistry.set(sessionId, dataset);
    return dataset;
}

export function getIssuer(
    sessionId: SessionId,
    target: Environment
): ResourceRegistryTargetDataset | null {
    const dataset = resourceRegistry.get(sessionId);
    if (!dataset) {
        return null;
    }
    if (target) {
        return dataset[target];
    }
    return dataset.frontend;
}

/**
 * @returns the modified session data object
 */
export async function registerIssuer(
    sessionObject: SessionDataRaw,
    resource: SessionIssuer,
    resourceUuid: ResourceUUID,
    target: Environment
): Promise<SessionDataRaw> {
    if (!sessionObject.issuer) {
        sessionObject.issuer = {};
    }
    sessionObject.issuer[target] = {
        resource: resource,
        uuid: resourceUuid
    };
    sessionObject[getSessionSlot(resource)] = {
        uuid: resourceUuid
    };
    if (!["api", "guest"].includes(resource)) {
        return await registerSignin(sessionObject, resource);
    }
    return sessionObject;
}

async function registerSignin(
    sessionObject: SessionDataRaw,
    resource: ResourceIdentifier
): Promise<SessionDataRaw> {
    let target: Environment;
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
            if (!isMemberTemplate(resource)) {
                throw `invalid resource ${resource} provided`;
            }
            target = "frontend";
            break;
    }
    if (!sessionObject.signin) {
        sessionObject.signin = {};
    }
    if (target === "backend" || target === "frontend") {
        sessionObject.signin[target] = true;
    }
    if (target === "frontend" && "guest" in sessionObject) {
        // looked up by the uuid the session keeps - the session data read from the store carries no
        // `id` of its own, only the express session object does (e.g. `session/signin/execute` passes the former)
        const guestUuid = sessionObject.guest?.uuid;
        const guestData = guestUuid
            ? await database.guest.data.get(guestUuid)
            : sessionObject.id
                ? await database.guest.data.getBySessionId(sessionObject.id)
                : null;
        // a guest that is gone already leaves nothing to clean up, which is no reason to fail the signin
        if (guestData) {
            await hook["guest/delete"](guestData.uuid);
        }
        delete sessionObject.guest;
    }
    return sessionObject;
}

/**
 * removes a session from the session registry and destroys the session object
 */
export async function deregister(req: HTTPRequest< { target?: BrowserEnvironment } >): Promise<void> {
    return new Promise(function (resolve, reject) {
        if (!req.session.signin) {
            throw "no signed in resource in session";
        }
        if (!req.session.issuer) {
            throw "can not detect session issuer";
        }
        // determine the target from the session itself
        const signedInTargets = (["backend", "frontend"] as BrowserEnvironment[]).filter(item => Boolean(req.session.issuer?.[item]));
        const { target: targetRequested } = req.params;
        if (targetRequested && !signedInTargets.some(item => item === targetRequested)) {
            throw `no signed in session for target ${targetRequested} found`
        }
        const target: BrowserEnvironment = (() => {
            if (targetRequested) {
                return targetRequested
            }
            const [ signedInTarget ] = signedInTargets;
            if (signedInTargets.length === 1 && signedInTarget) {
                return signedInTarget
            }
            const setting = core.cache.core.get<Setting>("setting");
            const regexBackend = new RegExp(`/${setting.core.link.backend.namespace}`);
            return req.headers.referer && regexBackend.test(req.headers.referer) === true
                ? "backend"
                : "frontend";
        })();
        delete req.session.signin[target];
        delete req.session.issuer[target];
        if (target === "backend") {
            delete req.session.user;
        }
        const registryData = resourceRegistry.get(req.sessionID);
        if (!registryData) {
            throw `session id ${req.sessionID} not found in the session registry`;
        }
        registryData[target] = null;
        resourceRegistry.set(req.sessionID, registryData);
        switch (target) {
            case "frontend":
                core.cache.session.clearBySession(req.sessionID);
                break;
            case "backend":
                core.cache.session.clearBySession(req.sessionID, "backend");
                break;
        }
        if (Object.keys(req.session.signin).length === 0) {
            resourceRegistry.delete(req.sessionID);
            req.session.destroy(error => {
                if (error) {
                    return reject(error);
                }
                resolve();
            });
        } else {
            resolve();
        }
    });
}

/**
 * signs a session out of everything - the stored session, its entry here and its cached context. for a session of
 * another browser (e.g. after a change of the password), not the one of the request, see `deregister` for that
 */
export async function destroySession(sessionId: SessionId): Promise<void> {
    await database.session.data.remove(sessionId);
    resourceRegistry.delete(sessionId);
    core.cache.session.clearBySession(sessionId);
}

/**
 * the code of a resource on the member template changed - its accounts stay signed in
 */
export function renameResource(from: ResourceIdentifier, to: ResourceIdentifier): void {
    for (const { frontend } of resourceRegistry.values()) {
        if (frontend?.resource === from) {
            frontend.resource = to as SessionIssuer;
        }
    }
}

/**
 * gets an array containing all session ids where the resource is signed in
 */
export function getSessionIdsByResource(
    resourceUuid: ResourceUUID
): SessionId[] {
    const sessionIds = [];
    for (const [sessionId, resourceData] of resourceRegistry.entries()) {
        for (const target in resourceData) {
            if (resourceData[target as Environment]?.uuid === resourceUuid) {
                sessionIds.push(sessionId);
            }
        }
    }
    if (sessionIds.length === 0) {
        throw `no session id for resource uuid ${resourceUuid} found`;
    }
    return sessionIds;
}

export function getResourceBySessionId(
    sessionId: SessionId
): ResourceRegistryDataset {
    const registryData = resourceRegistry.get(sessionId);
    if (!registryData) {
        throw `sessionId ${sessionId} not found`;
    }
    return registryData;
}
