import { addClientCallback, clientSocket } from "../../socket/connection.js";
import hook from "../../hook/index.js";
import * as shared from "../../shared/index.js";
import * as coreCacheTheme from "../cache/theme.js";
import * as coreCacheCore from "../cache/core.js";
import * as coreCacheSession from "../cache/session.js";
import * as coreContextShared from "./shared.js";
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
};

/**
 * creates a context object for listeners call by a given session and client
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {import("@hubsome/types").ClientUUID} clientUuid
 * @param {import("@hubsome/types").Environment} target
 * @returns {Promise<import("@hubsome/types").ContextListener>}
 */
async function get(sessionId, clientUuid, target) {
    try {
        const contextShared = await core.context.shared.get(sessionId, target);
        const context = {
            client: {
                // method for rerendering the dom
                refresh: async function (querySelector) {
                    const cacheSession = core.cache.session.get(
                        sessionId,
                        target,
                        false
                    );
                    cacheSession.connection.request.initial = false;
                    const cacheSessionTmp = {
                        ...cacheSession,
                        ...cacheSession._tmp
                    };
                    const {
                        connection: {
                            request: { resource, resource_slug }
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
                        query_selector:
                            querySelector ??
                            core.cache.theme.get("data").config.setting?.client
                                ?.root_query_selector ??
                            "main"
                    };
                    switch (target) {
                        case "frontend":
                            try {
                                const { html, css, js, url } = await hook[
                                    "render/site"
                                ](
                                    sessionId,
                                    resource,
                                    resource_slug,
                                    cacheSessionTmp,
                                    {
                                        layout: cacheSessionTmp._layout
                                            ? cacheSessionTmp._layout ===
                                              "private"
                                                ? "default"
                                                : cacheSessionTmp._layout
                                            : true,
                                        data: {
                                            origin: "listener",
                                            context:
                                                cacheSession.site?.current ??
                                                null
                                        }
                                    },
                                    target
                                );
                                data.html = html;
                                data.css = css;
                                data.js = js;
                                data.url = url;
                            } catch (error) {
                                const { html, css, js, url } = await hook[
                                    "render/site"
                                ](
                                    sessionId,
                                    "page",
                                    "status",
                                    cacheSessionTmp,
                                    {
                                        layout: cacheSessionTmp._layout
                                            ? cacheSessionTmp._layout ===
                                              "private"
                                                ? "default"
                                                : cacheSessionTmp._layout
                                            : true,
                                        data: {
                                            origin: "listener",
                                            context:
                                                cacheSession.site?.current ??
                                                null
                                        }
                                    },
                                    target
                                );
                                data.html = html;
                                data.css = css;
                                data.js = js;
                                data.url = url;
                            }
                            break;
                        case "backend":
                            data.html = await backend.renderViewFromFile(
                                shared.path.makeAbsolute(
                                    cacheSessionTmp._view,
                                    "view"
                                ),
                                {
                                    ...cacheSessionTmp,
                                    layout: cacheSessionTmp._layout,
                                    data: {
                                        origin: "listener"
                                    }
                                }
                            );
                            break;
                    }
                    addClientCallback(
                        clientUuid,
                        uuid,
                        data,
                        "@hubsome/client/refresh"
                    );
                },
                //
                reload: function () {
                    const cacheSession = core.cache.session.get(
                        sessionId,
                        target,
                        false
                    );
                    cacheSession.connection.request.initial = false;
                    addClientCallback(
                        clientUuid,
                        shared.uuid.create(),
                        null,
                        "@hubsome/client/reload"
                    );
                    return true;
                },
                //
                redirect: function (slug) {
                    const setting = core.cache.core.get("setting");
                    const cacheSession = core.cache.session.get(
                        sessionId,
                        target,
                        false
                    );
                    cacheSession.connection.request.initial = false;
                    const siteData = core.cache.core.getResourceByKey(
                        "page",
                        "slug",
                        slug
                    );
                    addClientCallback(
                        clientUuid,
                        shared.uuid.create(),
                        {
                            url: `${setting.core.link.root.url}${siteData.url}`,
                            query: cacheSession.connection.request.query
                        },
                        "@hubsome/client/redirect"
                    );
                    return true;
                },
                // transfer and download a buffer
                download: function (fileBuffer, fileName) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            buffer: fileBuffer,
                            name: fileName
                        },
                        "@hubsome/client/download"
                    );
                    return true;
                },
                // execute a function client-side
                execute: function (method, ...parameters) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            method,
                            data: parameters
                        },
                        "@hubsome/client/execute"
                    );
                    return true;
                },
                // set focus on element
                setFocus: function (querySelector, focus) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            query_selector: querySelector,
                            focus: focus ? focus : true
                        },
                        "@hubsome/client/focus"
                    );
                    return true;
                },
                //
                setValue: function (querySelector, value) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            query_selector: querySelector,
                            value: value ? value : ""
                        },
                        "@hubsome/client/value"
                    );
                    return true;
                },
                //
                setParam: function (key, value) {
                    const uuid = shared.uuid.create();
                    const cacheSession = core.cache.session.get(
                        sessionId,
                        target,
                        false
                    );
                    cacheSession.connection.request.query[key] = value;
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            key: key,
                            value: value
                        },
                        "@hubsome/client/set-param"
                    );
                    return true;
                },
                //
                clearParams: function () {
                    const uuid = shared.uuid.create();
                    const cacheSession = core.cache.session.get(
                        sessionId,
                        target,
                        false
                    );
                    cacheSession.connection.request.query = {};
                    addClientCallback(
                        clientUuid,
                        uuid,
                        null,
                        "@hubsome/client/clear-params"
                    );
                    return true;
                },
                //
                deleteParam: function (key) {
                    const uuid = shared.uuid.create();
                    const cacheSession = core.cache.session.get(
                        sessionId,
                        target,
                        false
                    );
                    delete cacheSession.connection.request.query[key];
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            key: key
                        },
                        "@hubsome/client/delete-param"
                    );
                    return true;
                },
                addClass: function (querySelector, className) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            query_selector: querySelector,
                            class: className
                        },
                        "@hubsome/client/add-class"
                    );
                    return true;
                },
                removeClass: function (querySelector, className) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            query_selector: querySelector,
                            class: className
                        },
                        "@hubsome/client/remove-class"
                    );
                    return true;
                },
                addDataAttribute: function (
                    querySelector,
                    attributeName,
                    attributeValue
                ) {
                    const uuid = shared.uuid.create();
                    addClientCallback(
                        clientUuid,
                        uuid,
                        {
                            query_selector: querySelector,
                            name: attributeName,
                            value: attributeValue
                        },
                        "@hubsome/client/add-data-attribute"
                    );
                    return true;
                },
                session_id: sessionId,
                socket: clientSocket.get(clientUuid)
            },
            extension: await theme.active.getExtension(),
            // method for getting a namespace and its values from the session cache
            getValue: function (namespace) {
                const cacheSession = core.cache.session.get(
                    sessionId,
                    target,
                    false
                );
                return cacheSession[namespace];
            },
            // method for setting or overwriting values in the sessioncache by namespace
            // may be necessary to restrict access
            setValue: function (namespace, data) {
                const cacheSession = core.cache.session.get(
                    sessionId,
                    target,
                    false
                );
                cacheSession[namespace] = data;
                return true;
            },
            // method for setting or overwriting values in the sessioncache by namespace
            // may be necessary to restrict access
            setTempValue: function (namespace, data) {
                const cacheSession = core.cache.session.get(
                    sessionId,
                    target,
                    false
                );
                if (!cacheSession._tmp) {
                    cacheSession._tmp = {};
                }
                cacheSession._tmp[namespace] = data;
                return true;
            },
            clearTempValue: function (namespace) {
                const cacheSession = core.cache.session.get(
                    sessionId,
                    target,
                    false
                );
                if (!cacheSession._tmp) {
                    return;
                }
                delete cacheSession._tmp[namespace];
                return true;
            },
            getTempValue: function (namespace) {
                const cacheSession = core.cache.session.get(
                    sessionId,
                    target,
                    false
                );
                if (!cacheSession._tmp) {
                    return null;
                }
                return namespace
                    ? cacheSession._tmp[namespace]
                    : cacheSession._tmp;
            }
        };
        return Object.assign(context, contextShared);
    } catch (error) {
        throw error;
    }
}

export { get };
