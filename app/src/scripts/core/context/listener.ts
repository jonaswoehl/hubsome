import type {
    ClientUUID,
    ContextListener,
    Environment,
    ListenerTarget,
    Page,
    SessionCache,
    SessionId
} from "@types";

import {
    addClientCallback,
    clientSocket
} from "@src/scripts/socket/connection.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import * as coreCacheTheme from "@src/scripts/core/cache/theme.js";
import * as coreCacheCore from "@src/scripts/core/cache/core.js";
import * as coreCacheSession from "@src/scripts/core/cache/session.js";
import * as coreContextShared from "@src/scripts/core/context/shared.js";
import theme from "@src/scripts/theme/index.js";
import { backend } from "@src/scripts/core/engine/index.js";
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
 */
export async function get(
    sessionId: SessionId,
    clientUuid: ClientUUID,
    target: "frontend" | "backend"
): Promise<ContextListener> {
    const contextShared = await core.context.shared.get(sessionId, target);
    const context: ContextListener = {
        client: {
            // method for rerendering the dom
            refresh: async function (querySelector, options) {
                const cacheSession = core.cache.session.get(
                    sessionId,
                    target,
                    false
                );
                if (!cacheSession) {
                    throw `can not find session cache for session with id ${sessionId}`;
                }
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
                const data: {
                    html: string | null;
                    css: string | null;
                    js: string | null;
                    url: string | null;
                    query_selector: string;
                    view_transition: boolean;
                } = {
                    html: null,
                    css: null,
                    js: null,
                    url: null,
                    query_selector:
                        querySelector ??
                        core.cache.theme.get("data")?.config.setting?.client
                            ?.root_query_selector ??
                        "body",
                    view_transition: options?.view_transition ?? false
                };
                switch (target) {
                    case "frontend":
                        try {
                            if (!resource) {
                                throw "can not get resource";
                            }
                            if (!resource_slug) {
                                throw "can not get resource slug";
                            }
                            const { html, css, js, url } = await hook[
                                "render/site"
                            ](
                                sessionId,
                                resource,
                                resource_slug,
                                cacheSessionTmp,
                                {
                                    // without an explicit layout the render
                                    // hook resolves it from the site data
                                    layout: cacheSessionTmp._layout
                                        ? cacheSessionTmp._layout === "private"
                                            ? "default"
                                            : cacheSessionTmp._layout
                                        : undefined,
                                    data: {
                                        origin: "listener",
                                        context:
                                            cacheSession.connection.request
                                                .site ?? null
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
                                    // without an explicit layout the render
                                    // hook resolves it from the site data
                                    layout: cacheSessionTmp._layout
                                        ? cacheSessionTmp._layout === "private"
                                            ? "default"
                                            : cacheSessionTmp._layout
                                        : undefined,
                                    data: {
                                        origin: "listener",
                                        context:
                                            cacheSession.connection.request
                                                .site ?? null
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
                        if (!cacheSessionTmp._view) {
                            throw "can not find _view value in session cache";
                        }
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
                if (!cacheSession) {
                    throw `can not find session cache for session with id ${sessionId}`;
                }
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
            redirect: function (slug, param, query) {
                const setting = core.cache.core.get("setting");
                const cacheSession = core.cache.session.get(
                    sessionId,
                    target,
                    false
                );
                if (!cacheSession) {
                    throw `can not find session cache for session with id ${sessionId}`;
                }
                cacheSession.connection.request.initial = false;
                // the page in the language of the session, whose url carries that language's prefix
                const localeSession = cacheSession.connection.request.locale;
                const siteData = (localeSession
                    ? core.cache.core.get<Page>("page", localeSession)?.find(item => item.slug === slug)
                    : null) ?? core.cache.core.getResourceByKey<Page>(
                    "page",
                    "slug",
                    slug
                );
                addClientCallback(
                    clientUuid,
                    shared.uuid.create(),
                    {
                        url: `${setting.core.link.root.url}${siteData.url}${param && param.length > 0 ? "/" + param.join("/") : ""}`,
                        query: {
                            ...cacheSession.connection.request.query,
                            ...(query ?? {})
                        }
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
                if (!cacheSession) {
                    throw `can not find session cache for session with id ${sessionId}`;
                }
                if (!cacheSession.connection.request.query) {
                    cacheSession.connection.request.query = {};
                }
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
                if (!cacheSession) {
                    throw `can not find session cache for session with id ${sessionId}`;
                }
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
                if (!cacheSession) {
                    throw `can not find session cache for session with id ${sessionId}`;
                }
                if (!cacheSession.connection.request.query) {
                    return;
                }
                delete cacheSession.connection.request.query[key];
                addClientCallback(
                    clientUuid,
                    uuid,
                    {
                        key: key
                    },
                    "@hubsome/client/delete-param"
                );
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
            socket: clientSocket.get(clientUuid) ?? null
        },
        extension: await theme.active.getExtension(),
        // method for getting a namespace and its values from the session cache
        getValue: function (namespace) {
            const cacheSession = core.cache.session.get(
                sessionId,
                target,
                false
            );
            if (!cacheSession) {
                throw `can not find session cache for session with id ${sessionId}`;
            }
            return cacheSession[namespace as keyof SessionCache];
        },
        // method for setting or overwriting values in the session cache by namespace
        // may be necessary to restrict access
        setValue: (namespace, data) => {
            const cacheSession = core.cache.session.get(
                sessionId,
                target,
                false
            );
            if (!cacheSession) {
                throw `can not find session cache for session with id ${sessionId}`;
            }
            (cacheSession as any)[namespace] = data;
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
            if (!cacheSession) {
                throw `can not find session cache for session with id ${sessionId}`;
            }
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
            if (!cacheSession) {
                throw `can not find session cache for session with id ${sessionId}`;
            }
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
            if (!cacheSession) {
                throw `can not find session cache for session with id ${sessionId}`;
            }
            if (!cacheSession._tmp) {
                return null;
            }
            return namespace ? cacheSession._tmp[namespace] : cacheSession._tmp;
        },
        getValueFromTarget: <T extends ListenerTarget["value"]>(name: string, target: ListenerTarget | ListenerTarget[], type?: "string" | "number" | "object" | "boolean"): T => {
            const targetArray = Array.isArray(target) ? target : [target];
            const item = targetArray.find((item) => {
                return item.attributes.name === name
            });
            if (!item) {
                throw `no item with name ${name} found in target object`
            }
            if (type && item.value !== null) {
                if (typeof item.value !== type) {
                    throw `type of value does not match ${type} but is ${typeof item.value} instead`
                }
            }
            return item.value as T
        }
    };
    return Object.assign(context, contextShared);
}
