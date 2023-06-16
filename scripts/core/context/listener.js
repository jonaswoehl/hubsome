import { addSocketCallback, clearSocketSessionListener, socketSession } from "../../socket/connection.js";
import hook from "../../hook/index.js";
import * as shared from "../../shared/index.js";
import * as coreCacheTheme from "../cache/theme.js";
import * as coreCacheCore from "../cache/core.js";
import * as coreCacheSession from "../cache/session.js";
import * as coreContextShared from "./shared.js";
import * as session from "../../session/index.js";
import * as database from "../../database/index.js";
import * as locale from "../../locale/index.js";
import * as theme from "../../theme/index.js";

const core = {
    cache: {
        core: coreCacheCore,
        session: coreCacheSession,
        theme: coreCacheTheme
    },
    context: {
        shared: coreContextShared
    }
}

async function get(sessionId, target) {
    try {
        const contextShared = await core.context.shared.get();
        const context = {
            client: {
                // method for rerendering the dom
                refresh: (async function(querySelector) {
                    const cacheSession = core.cache.session.get(this);
                    cacheSession.connection.request.initial = false;
                    const cacheSessionTmp = {
                        ...cacheSession,
                        ...cacheSession._tmp
                    }
                    const { 
                        connection: { 
                            request: { 
                                resource, resource_slug 
                            } 
                        } 
                    } = cacheSession;
                    // clear all listener reference to prevent unnecessary memory usage, since the uuids are invalid after re-rendering
                    // clearSocketSessionListener(this);
                    const uuid = shared.uuid.create();
                    const { html, css, js, url } = await hook["render/site"](sessionId, resource, resource_slug, cacheSessionTmp, { 
                        layout: true,
                        data: {
                            origin: "listener"
                        } 
                    });
                    const data = {
                        html,
                        css,
                        js,
                        url,
                        query_selector: querySelector ?? (core.cache.theme.get("data").config.setting?.client?.root_query_selector ?? "main")
                    }
                    addSocketCallback(
                        this, 
                        target,
                        uuid, 
                        data, 
                        "_core/client/refresh"
                    );
                    return true
                }).bind(sessionId),
                //
                reload: (function() {
                    const cacheSession = core.cache.session.get(this);
                    cacheSession.connection.request.initial = false;
                    addSocketCallback(
                        this, 
                        target,
                        shared.uuid.create(), 
                        null, 
                        "_core/client/reload"
                    );
                    return true
                }).bind(sessionId),
                // transfer and download a buffer
                download: (function(fileBuffer, fileName) {
                    const uuid = shared.uuid.create();
                    addSocketCallback(
                        this, 
                        target,
                        uuid, 
                        {
                            buffer: fileBuffer, 
                            name: fileName
                        }, 
                        "_core/client/download"
                    );
                    return true
                }).bind(sessionId),
                // execute a function client-side
                execute: (function(method, ...parameters) {
                    const uuid = shared.uuid.create();
                    addSocketCallback(
                        this,
                        target,
                        uuid,
                        {
                            method: method,
                            data: parameters
                        },
                        "_core/client/execute"
                    );
                    return true
                }).bind(sessionId),
                // set focus on element
                setFocus: (function(querySelector, focus) {
                    const uuid = shared.uuid.create();
                    addSocketCallback(
                        this,
                        target,
                        uuid,
                        {
                            query_selector: querySelector,
                            focus: focus ? focus : true
                        },
                        "_core/client/focus"
                    );
                    return true

                }).bind(sessionId),
                //
                setValue: (function(querySelector, value) {
                    const uuid = shared.uuid.create();
                    addSocketCallback(
                        this,
                        target,
                        uuid,
                        {
                            query_selector: querySelector,
                            value: value ? value : ""
                        },
                        "_core/client/value"
                    );
                    return true
                }).bind(sessionId),
                // 
                setParam: (function(key, value) {
                    const uuid = shared.uuid.create();
                    const cacheSession = core.cache.session.get(sessionId);
                    cacheSession.connection.request.query[key] = value;
                    addSocketCallback(
                        this,
                        target,
                        uuid,
                        {
                            key: key,
                            value: value
                        },
                        "_core/client/set-param"
                    );
                    return true
                }).bind(sessionId),
                // 
                clearParams: (function() {
                    const uuid = shared.uuid.create();
                    const cacheSession = core.cache.session.get(sessionId);
                    cacheSession.connection.request.query = {};
                    addSocketCallback(
                        this,
                        target,
                        uuid,
                        null,
                        "_core/client/clear-params"
                    );
                    return true
                }).bind(sessionId),
                // 
                deleteParam: (function(key) {
                    const uuid = shared.uuid.create();
                    const cacheSession = core.cache.session.get(sessionId);
                    delete cacheSession.connection.request.query[key];
                    addSocketCallback(
                        this,
                        target,
                        uuid,
                        {
                            key: key
                        },
                        "_core/client/delete-param"
                    );
                    return true
                }).bind(sessionId),
                session_id: sessionId,
                socket: target ? socketSession.get(sessionId)[target] : socketSession.get(sessionId).frontend
            },
            session: {
                getIssuer: (function(target) {
                    return session.registry.getIssuer(this, target)
                }).bind(sessionId),
                getIssuerConfig: (async function(target) {
                    const issuer = session.registry.getIssuer(this, target);
                    const config = await database[issuer.resource].config.getCustom(issuer.uuid);
                    return config
                }).bind(sessionId),
                setIssuerConfig: (async function(config, target) {
                    const issuer = session.registry.getIssuer(this, target);
                    await database[issuer.resource].config.updateCustom(config, issuer.uuid);
                    const cacheSession = core.cache.session.get(sessionId);
                    cacheSession.session[issuer.resource].config.custom = config;
                    cacheSession.session.issuer[target ?? "frontend"].config.custom = config;
                    return true
                }).bind(sessionId),
                resetIssuerConfig: (async function(target) {
                    const issuer = session.registry.getIssuer(this, target);
                    await database[issuer.resource].config.resetCustom(this);
                    return true
                }.bind(sessionId)),
                setLocale: (async function(localeRequested) {
                    if (await locale.request.isLocaleSupported(localeRequested) === false) {
                        throw `locale ${localeRequested} is not supported`
                    }
                    const sessionData = await database.session.data.getBySessionId(this);
                    sessionData.data.locale = localeRequested;
                    await database.session.data.updateData(this, sessionData.data);
                    core.cache.session.clearBySession(this);
                    return true
                }).bind(sessionId)
            },
            extension: await theme.active.getExtension(),
            hook: hook,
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
                // core.cache.session.set(sessionId, cacheSession);
                return true
            }).bind(sessionId),
            // method for setting or overwriting values in the sessioncache by namespace
            // may be necessary to restrict access
            setTempValue: (function(namespace, data) {
                const cacheSession = core.cache.session.get(sessionId);
                if (!cacheSession._tmp) {
                    cacheSession._tmp = {};
                }
                cacheSession._tmp[namespace] = data;
                // core.cache.session.set(sessionId, cacheSession);
                return true
            }).bind(sessionId),
            getTempValue: (function(namespace) {
                const cacheSession = core.cache.session.get(sessionId);
                if (!cacheSession._tmp) {
                    return {}
                }
                return namespace ? cacheSession._tmp[namespace] : cacheSession._tmp
            })
        }
        return Object.assign(context, contextShared)
    } catch(error) {
        throw error
    }
}

export { get }