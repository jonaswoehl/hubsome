import { addClientCallback, clientSocket } from "../../socket/connection.js";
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
import { backend } from "../engine/index.js";
import htmlParser from "node-html-parser";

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

async function get(sessionId, clientUuid, target, options) {
    try {
        const contextShared = await core.context.shared.get();
        const context = {
            client: {
                // method for rerendering the dom
                refresh: async function(querySelector) {
                    const cacheSession = core.cache.session.get(sessionId, target, false);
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
                    // clearSessionListener(this);
                    const uuid = shared.uuid.create();
                    const data = {
                        html: null,
                        css: null,
                        js: null,
                        url: null,
                        query_selector: querySelector ?? (core.cache.theme.get("data").config.setting?.client?.root_query_selector ?? "main")
                    }
                    switch (target) {
                        case "frontend":
                            const { html, css, js, url } = await hook["render/site"](sessionId, resource, resource_slug, cacheSessionTmp, { 
                                layout: true,
                                data: {
                                    origin: "listener"
                                } 
                            }, target);
                            data.html = html;
                            data.css = css;
                            data.js = js;
                            data.url = url;
                            break;
                        case "backend":
                            data.html = await backend.renderViewFromFile(shared.path.makeAbsolute(cacheSessionTmp._view, "view"), {
                                ...cacheSessionTmp,
                                layout: true,
                                data: {
                                    origin: "listener"
                                }
                            })
                            break;
                    }
                    /*
                    const t0 = performance.now()
                    console.log(htmlParser.parse(data.html).querySelector(querySelector).innerHTML)
                    console.log(`parsing html with selector ${querySelector} took ${performance.now() - t0} ms`)
                    */
                    addClientCallback(
                        clientUuid,
                        uuid,
                        data,
                        "_core/client/refresh"
                    )
                    return true
                },
                //
                reload: function() {
                    const cacheSession = core.cache.session.get(sessionId, target, false);
                    cacheSession.connection.request.initial = false;
                    addClientCallback(
                        clientUuid,
                        shared.uuid.create(),
                        null,
                        "_core/client/reload"
                    )
                    return true
                },
                // transfer and download a buffer
                download: function(fileBuffer, fileName) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            buffer: fileBuffer, 
                            name: fileName
                        },
                        "_core/client/download"
                    )
                    return true
                },
                // execute a function client-side
                execute: function(method, ...parameters) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            method: method,
                            data: parameters
                        },
                        "_core/client/execute"
                    )
                    return true
                },
                // set focus on element
                setFocus: function(querySelector, focus) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            query_selector: querySelector,
                            focus: focus ? focus : true
                        },
                        "_core/client/focus"
                    )
                    return true

                },
                //
                setValue: function(querySelector, value) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            query_selector: querySelector,
                            value: value ? value : ""
                        },
                        "_core/client/value"
                    )
                    return true
                },
                // 
                setParam: function(key, value) {
                    const uuid = shared.uuid.create();
                    const cacheSession = core.cache.session.get(sessionId, target, false);
                    cacheSession.connection.request.query[key] = value;
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            key: key,
                            value: value
                        },
                        "_core/client/set-param"
                    )
                    return true
                },
                // 
                clearParams: function() {
                    const uuid = shared.uuid.create();
                    const cacheSession = core.cache.session.get(sessionId, target, false);
                    cacheSession.connection.request.query = {};
                    addClientCallback(
                        clientUuid,
                        uuid,
                        null,
                        "_core/client/clear-params"
                    )
                    return true
                },
                // 
                deleteParam: function(key) {
                    const uuid = shared.uuid.create();
                    const cacheSession = core.cache.session.get(sessionId, target, false);
                    delete cacheSession.connection.request.query[key];
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            key: key
                        },
                        "_core/client/delete-param"
                    )
                    return true
                },
                addClass: function(querySelector, className) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            query_selector: querySelector,
                            class: className
                        },
                        "_core/client/add-class"
                    )
                    return true
                },
                removeClass: function(querySelector, className) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            query_selector: querySelector,
                            class: className
                        },
                        "_core/client/remove-class"
                    )
                    return true
                },
                addDataAttribute: function(querySelector, attributeName, attributeValue) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            query_selector: querySelector,
                            name: attributeName,
                            value: attributeValue
                        },
                        "_core/client/add-data-attribute"
                    )
                    return true
                },
                session_id: sessionId,
                socket: clientSocket.get(clientUuid)
            },
            session: {
                id: sessionId,
                getIssuer: function() {
                    return session.registry.getIssuer(sessionId, target)
                },
                getIssuerConfig: async function() {
                    const issuer = session.registry.getIssuer(sessionId, target);
                    switch (target) {
                        case "frontend": {
                            const config = await database[issuer.resource].config.getCustom(issuer.uuid);
                            return config
                        }
                        case "backend": {
                            const config = await database.user.config.get(issuer.uuid)
                            return config
                        }
                    }
                },
                setIssuerConfig: async function(config) {
                    const issuer = session.registry.getIssuer(sessionId, target);
                    switch (target) {
                        case "frontend": {
                            const cacheSession = core.cache.session.get(sessionId, "frontend", false);
                            if (!cacheSession.session[issuer.resource].config) {
                                await this.resetIssuerConfig();
                            }
                            await database[issuer.resource].config.updateCustom(config, issuer.uuid);
                            cacheSession.session[issuer.resource].config.custom = config;
                            cacheSession.session.issuer["frontend"].config.custom = config;
                            break;
                        }
                        case "backend": {
                            await database.user.config.update(issuer.uuid, config);
                            const cacheSession = core.cache.session.get(sessionId, "backend", false);
                            cacheSession.session.user.config = config;
                            cacheSession.session.issuer["backend"].config = config;
                            break;
                        }
                    }
                    return true
                },
                resetIssuerConfig: async function() {
                    const issuer = session.registry.getIssuer(sessionId, target);
                    await database[issuer.resource].config.resetCustom(issuer.uuid);
                    const cacheSession = core.cache.session.get(sessionId, "frontend", false);
                    const configUpdated = await database[issuer.resource].config.get(issuer.uuid);
                    cacheSession.session[issuer.resource].config = configUpdated;
                    cacheSession.session.issuer[target].config = configUpdated;
                    return true
                },
                setLocale: async function(localeRequested) {
                    if (await locale.request.isLocaleSupported(localeRequested) === false) {
                        throw `locale ${localeRequested} is not supported`
                    }
                    const sessionData = await database.session.data.getBySessionId(sessionId);
                    sessionData.data.locale = localeRequested;
                    await database.session.data.updateData(sessionId, sessionData.data);
                    return true
                }
            },
            extension: await theme.active.getExtension(),
            hook: hook,
            // method for getting a namespace and its values from the session cache
            getValue: function(namespace) {
                const cacheSession = core.cache.session.get(sessionId, target, false);
                return cacheSession[namespace]
            },
            // method for setting or overwriting values in the sessioncache by namespace
            // may be necessary to restrict access
            setValue: function(namespace, data) {
                const cacheSession = core.cache.session.get(sessionId, target, false);
                cacheSession[namespace] = data;
                return true
            },
            // method for setting or overwriting values in the sessioncache by namespace
            // may be necessary to restrict access
            setTempValue: function(namespace, data) {
                const cacheSession = core.cache.session.get(sessionId, target, false);
                if (!cacheSession._tmp) {
                    cacheSession._tmp = {};
                }
                cacheSession._tmp[namespace] = data;
                return true
            },
            getTempValue: (function(namespace) {
                const cacheSession = core.cache.session.get(sessionId, target, false);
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