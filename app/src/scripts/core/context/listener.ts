import type {
    ClientUUID,
    ContextListener,
    Environment,
    ListenerTarget,
    Page,
    SessionCache,
    SessionId,
    SocketResponseClientRefresh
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
import { getThemeContext } from "@src/scripts/theme/option-context.js";
import * as clientPage from "@src/scripts/session/client-page.js";
import { isPrivateLocked } from "@src/scripts/session/private.js";
import { backend, frontend } from "@src/scripts/core/engine/index.js";
import htmlParser from "node-html-parser";
import path from "path";
import * as config from "@src/config.js";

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
 * brings the context of the session into the language of a page - it holds the resources in the language of the page
 * opened last, which may be another one in another tab
 */
async function alignLocale(sessionId: SessionId, page: clientPage.ClientPage | null): Promise<void> {
    const locale = page?.target === "frontend" ? page.connection.request.locale : null;
    const cacheSession = locale ? core.cache.session.get(sessionId, "frontend", false) : null;
    if (locale && cacheSession && cacheSession.connection.request.locale !== locale) {
        await core.cache.session.rebuild("frontend", sessionId, { locale });
    }
}

/**
 * creates a context object for listeners call by a given session and client
 */
export async function get(
    sessionId: SessionId,
    clientUuid: ClientUUID,
    target: "frontend" | "backend"
): Promise<ContextListener> {
    // read anew at every use - it is not there for a client whose page the server does not know (anymore)
    const getPage = () => clientPage.get(clientUuid, sessionId);
    /**
     * the request of the page the listener runs for
     */
    function getRequest(): SessionCache["connection"]["request"] {
        const page = getPage();
        if (page) {
            return page.connection.request;
        }
        const cacheSession = core.cache.session.get(sessionId, target, false);
        if (!cacheSession) {
            throw `can not find session cache for session with id ${sessionId}`;
        }
        return cacheSession.connection.request;
    }
    await alignLocale(sessionId, getPage());
    const contextShared = await core.context.shared.get(sessionId, target);
    const { session } = contextShared;
    contextShared.session = {
        ...session,
        setLocale: async function (locale) {
            await session.setLocale(locale);
            const page = getPage();
            if (page) {
                page.connection.request.locale = locale;
            }
        }
    };
    const context: ContextListener = {
        client: {
            // method for rerendering the dom
            refresh: async function (querySelector, options) {
                const page = getPage();
                if (!page) {
                    // e.g. after a restart - the browser still knows the address of its page
                    context.client.reload();
                    return;
                }
                await alignLocale(sessionId, page);
                const cacheSession = core.cache.session.get(
                    sessionId,
                    target,
                    false
                );
                if (!cacheSession) {
                    throw `can not find session cache for session with id ${sessionId}`;
                }
                page.connection.request.initial = false;
                const cacheSessionPage = clientPage.getContext(cacheSession, page);
                const cacheSessionTmp: Record<string, any> = {
                    ...cacheSessionPage,
                    // the options of the theme with those the page previews
                    ...(target === "frontend" ? { theme: getThemeContext(cacheSessionPage) } : {}),
                    ...page.view_data,
                    ...page.temp
                };
                const { resource, resource_slug, site } = page.connection.request;
                // clear all listener reference to prevent unnecessary memory usage, since the uuids are invalid after re-rendering
                // clearSessionListener(this);
                const uuid = shared.uuid.create();
                const data: Partial<SocketResponseClientRefresh["data"]> = {
                    query_selector:
                        querySelector ??
                        core.cache.theme.get("data")?.config.setting?.client
                            ?.root_query_selector ??
                        "body",
                    view_transition: options?.view_transition ?? false
                };
                switch (target) {
                    case "frontend":
                        // private mode answered the page with its view (the request holds no page then) - the page behind it is
                        // not sent, whatever asks for the refresh (e.g. the time zone of a new visitor)
                        if (page.view === "private" && !resource) {
                            // the password was entered in another tab, or private mode was switched off
                            if (!isPrivateLocked(cacheSession.session)) {
                                context.client.reload();
                                return;
                            }
                            const themeActive = core.cache.theme.get("data");
                            if (!themeActive) {
                                throw "no active theme found";
                            }
                            data.html = await frontend.renderViewFromFile(
                                path.join(config.app.theme.path_absolute, themeActive.file.name, "views", "private.hbs"),
                                {
                                    ...cacheSessionTmp,
                                    layout: core.cache.theme.get("layout")?.includes("private") ? "private" : "default",
                                    data: {
                                        origin: "listener"
                                    },
                                    cache: frontend.config.cache
                                }
                            );
                            data.css = null;
                            data.js = null;
                            data.url = page.connection.request.path ?? "/";
                            break;
                        }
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
                                    layout: page.layout
                                        ? page.layout === "private"
                                            ? "default"
                                            : page.layout
                                        : undefined,
                                    data: {
                                        origin: "listener",
                                        context: site ?? null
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
                                    layout: page.layout
                                        ? page.layout === "private"
                                            ? "default"
                                            : page.layout
                                        : undefined,
                                    data: {
                                        origin: "listener",
                                        context: site ?? null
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
                        if (!page.view) {
                            throw "the view of the page is not known";
                        }
                        data.html = await backend.renderViewFromFile(
                            shared.path.makeAbsolute(
                                page.view,
                                "view"
                            ),
                            {
                                ...cacheSessionTmp,
                                layout: page.layout,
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
                const request = getRequest();
                request.initial = false;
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
                const request = getRequest();
                request.initial = false;
                // the page in the language of the session, whose url carries that language's prefix
                const localeSession = request.locale;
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
                            ...request.query,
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
                        focus: focus !== false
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
                        value: value ?? ""
                    },
                    "@hubsome/client/value"
                );
                return true;
            },
            //
            setParam: function (key, value) {
                const uuid = shared.uuid.create();
                const request = getRequest();
                if (!request.query) {
                    request.query = {};
                }
                request.query[key] = value;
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
                const request = getRequest();
                request.query = {};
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
                const request = getRequest();
                if (!request.query) {
                    return;
                }
                delete request.query[key];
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
        // method for getting a namespace and its values from the session cache - the request (connection) is the one of the page
        getValue: function (namespace) {
            const cacheSession = core.cache.session.get(
                sessionId,
                target,
                false
            );
            if (!cacheSession) {
                throw `can not find session cache for session with id ${sessionId}`;
            }
            return clientPage.getContext(cacheSession, getPage())[namespace as keyof SessionCache];
        },
        // method for setting or overwriting values in the session cache by namespace
        // may be necessary to restrict access
        setValue: (namespace, data) => {
            const page = getPage();
            if (namespace === "connection" && page) {
                page.connection = data;
                return true;
            }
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
        // the temp values belong to the page - without one, there is nothing they could be rendered in
        setTempValue: function (namespace, data) {
            const page = getPage();
            if (page) {
                page.temp = { ...page.temp, [namespace]: data };
            }
            return true;
        },
        clearTempValue: function (namespace) {
            const page = getPage();
            if (!page?.temp) {
                return;
            }
            delete page.temp[namespace];
            return true;
        },
        getTempValue: function (namespace) {
            const temp = getPage()?.temp;
            if (!temp) {
                return null;
            }
            return namespace ? temp[namespace] : temp;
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
