import { addSocketCallback, clearSocketSessionListener, socketSession } from "../../socket/connection.js";
import hook from "../../hook/index.js";
import * as shared from "../../shared/index.js";
import * as coreCacheCore from "../cache/core.js";
import * as coreCacheSession from "../cache/session.js";
import * as coreContextShared from "./shared.js";
const core = {
    cache: {
        core: coreCacheCore,
        session: coreCacheSession
    },
    context: {
        shared: coreContextShared
    }
}

async function get(sessionId) {
    try {
        const contextShared = await core.context.shared.get();
        const cacheSession = core.cache.session.get(sessionId);
        const { connection: { request: { resource, resource_slug, locale } } } = cacheSession;
        const context = {
            // method for rerendering the dom
            reRender: (async function() {
                // clear all listener reference to prevent unnecessary memory usage, since the uuids are invalid after re-rendering
                clearSocketSessionListener(this);
                const uuid = shared.uuid.create();
                addSocketCallback(this, uuid, await listener["render/site"](sessionId, resource, resource_slug, null, { layout: true }), "rerender");
                return true
            }).bind(sessionId),
            // method for getting a namespace and its values from the session cache
            getValue: (function(namespace) {
                const cacheSession = core.cache.session.get(sessionId);
                return cacheSession[namespace]
            }).bind(sessionId),
            // method for setting or overwriting values in the sessioncache by namespace
            // may be necessary to restrict access
            setValue: (function(namespace, data) {
                const cacheSession = core.cache.session.get(sessionId);
                cacheSession[namespace] = data;
                core.cache.session.set(sessionId, cacheSession);
                return true
            }).bind(sessionId)
        }
        return Object.assign(context, contextShared)
    } catch(error) {
        throw error
    }
}

export { get }