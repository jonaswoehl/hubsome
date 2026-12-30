import type {
    ContextShared,
    ContextSharedBoot,
    HTTPMethod,
    SessionId,
    SessionIssuerBackend,
    SessionIssuerFrontend,
    SessionIssuerResourceFrontend,
    User,
    UserConfig
} from "@types";

import locale from "@src/scripts/locale/index.js";
import email from "@src/scripts/email/index.js";
import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import hook, { hookPublic } from "@src/scripts/hook/index.js";
import session from "@src/scripts/session/index.js";
import core from "@src/scripts/core/index.js";
import { translate as translateBackend } from "@src/scripts/locale/backend.js";
import { getSessionLocale } from "@src/scripts/locale/session.js";
import { translateFrontend } from "@src/scripts/helper/localize.js";
import { registerApiCustomEndpoint, registerApiInfo, registerHttpRoute } from "@src/scripts/theme/active.js";
import { registerAppClient } from "@src/scripts/session/app-client.js";
import { builder as memberAccessBuilder } from "@src/scripts/member-access/builder.js";
import { StatusError } from "@src/scripts/shared/status.js";
import * as uuid from "@src/scripts/shared/uuid.js";
import { isEmail } from "@src/scripts/shared/email.js";
import * as slug from "@src/scripts/shared/slug.js";
import { registerMemberAccessExtension } from "@src/scripts/member-access/rules.js";
import { registerMemberAccessValidator } from "@src/scripts/member-access/validator.js";
import { registerMemberDeleteHandler } from "@src/scripts/hook/member/delete-handler.js";
import { registerMemberExportHandler } from "@src/scripts/hook/member/export-handler.js";
import { runAsSystemRecorded } from "@src/scripts/member-access/enforce.js";
import { registerEventHandler } from "@src/scripts/webhook/handler.js";
import { registerEditorCard } from "@src/scripts/editor/editor-card.js";
import { registerExtensionBackgroundJob } from "@src/scripts/core/background_job/registry.js";
import { registerExtensionScheduleJob } from "@src/scripts/core/schedule_job/registry.js";
import { registerEditorPattern } from "@src/scripts/editor/pattern.js";
import { withoutEditorCardMarkData } from "@src/scripts/editor/card-asset.js";

import { emitter } from "../cache/session.js";
import { withConfigInit } from "@src/scripts/theme/config-init.js";

const hookForExtension = new Map<string, typeof hookPublic>();

/**
 * whether a value is a slug a page or a post may take - the check of the core throws why it is not, an extension only
 * gets the answer
 */
function validateSlug(value: unknown, whitelist?: string[]): boolean {
    if (typeof value !== "string") {
        return false;
    }
    try {
        return slug.validate(value, whitelist);
    } catch {
        return false;
    }
}

/**
 * the hooks an extension is handed - `resource/initialize` takes the member access rules it declares
 * (`member_access_extension`) along with the extension, as they hold in memory for this boot only.
 * without an extension (a listener of the core) the hooks as they are
 */
function getHookForExtension(extensionCode: string | undefined): typeof hookPublic {
    if (!extensionCode) {
        return hookPublic;
    }
    let extended = hookForExtension.get(extensionCode);
    if (!extended) {
        extended = Object.freeze({
            ...hookPublic,
            "resource/initialize": (resourceData: Parameters<typeof hookPublic["resource/initialize"]>[0]) => {
                const { member_access_extension: rule, ...definition } = resourceData;
                if (rule !== undefined && rule !== null) {
                    registerMemberAccessExtension(extensionCode, definition.code, rule, { custom: true });
                }
                return hookPublic["resource/initialize"](definition);
            }
        });
        hookForExtension.set(extensionCode, extended);
    }
    return extended;
}

export async function get(
    sessionId: null,
    target: "frontend",
    /** the code of the extension this context is being handed to  
     * required for `api.register` to be able to attribute the endpoint to an extension */
    extensionCode?: string
): Promise<ContextSharedBoot>;
export async function get(
    sessionId: SessionId,
    target: "frontend" | "backend"
): Promise<ContextShared>;
export async function get(
    sessionId: SessionId | null,
    target: "frontend" | "backend",
    extensionCode?: string
): Promise<ContextSharedBoot | ContextShared> {
    const apiContext: Record<string, any> = {};
    const regex = /api\/route\//gm;
    const keys = Object.keys(hook) as (keyof typeof hook)[];
    for (const key of keys) {
        if (regex.test(key) && key !== "api/route/registered") {
            apiContext[key.replace(regex, "")] = hook[key];
        }
    }
    const engine = await import("../engine/index.js");
    /**
     * the language of the session in its target: in the backend the one of its interface (the config of
     * the user, else their browser), in the frontend the one of the website the visitor reads
     * 
     * read at every call, so it follows a switch of the language
     */
    function getLocaleCurrent(): string {
        return getSessionLocale(sessionId, target);
    }
    return {
        api: {
            execute: (route, query, method) => {
                if (route in apiContext) {
                    return apiContext[route](sessionId, query);
                }
                const path = route.startsWith("/") ? route : `/${route}`;
                return hook["api/route/registered"](
                    null,
                    sessionId,
                    path,
                    query,
                    (method ?? "GET").toLowerCase() as HTTPMethod,
                    false
                );
            },
            register: (endpoint, action, callback, options) => {
                if (!extensionCode) {
                    throw "registering a custom api endpoint requires an extension code, but none was provided to context.shared.get()";
                }
                registerApiCustomEndpoint(
                    extensionCode,
                    endpoint,
                    action.toLowerCase() as HTTPMethod,
                    callback,
                    options
                );
            },
            info: (callback) => {
                if (!extensionCode) {
                    throw "adding to /api/status/instance requires an extension code, but none was provided to context.shared.get()";
                }
                registerApiInfo(extensionCode, callback);
            },
            client: (client) => {
                if (!extensionCode) {
                    throw "registering an app client requires an extension code, but none was provided to context.shared.get()";
                }
                registerAppClient(extensionCode, client);
            }
        },
        status: (code, reason, message, data) => new StatusError(code, reason, message, data),
        validate: Object.freeze({
            uuid: uuid.verify,
            email: isEmail,
            slug: validateSlug
        }),
        slugify: slug.slugify,
        memberAccess: {
            builder: memberAccessBuilder,
            native: (resource, rule) => {
                if (!extensionCode) {
                    throw "declaring the member access of a resource requires an extension code, but none was provided to context.shared.get()";
                }
                if (core.cache.core.get<{ code: string }>("resource")?.some(item => item.code === resource)) {
                    throw `${resource} is a custom resource - its rules are declared with resource/initialize`;
                }
                registerMemberAccessExtension(extensionCode, resource, rule);
            },
            validator: (resource, validator) => {
                if (!extensionCode) {
                    throw "adding a validator requires an extension code, but none was provided to context.shared.get()";
                }
                registerMemberAccessValidator(extensionCode, resource, validator);
            },
            asSystem: runAsSystemRecorded
        },
        member: {
            onDelete: (handler) => {
                if (!extensionCode) {
                    throw "adding a handler of the member delete requires an extension code, but none was provided to context.shared.get()";
                }
                registerMemberDeleteHandler(extensionCode, handler);
            },
            onExport: (handler) => {
                if (!extensionCode) {
                    throw "adding a handler of the member export requires an extension code, but none was provided to context.shared.get()";
                }
                registerMemberExportHandler(extensionCode, handler);
            }
        },
        http: {
            register: (prefix, callback) => {
                if (!extensionCode) {
                    throw "registering a http route requires an extension code, but none was provided to context.shared.get()";
                }
                registerHttpRoute(extensionCode, prefix, callback);
            }
        },
        event: {
            on: (pattern, handler) => {
                if (!extensionCode) {
                    throw "subscribing to an event requires an extension code, but none was provided to context.shared.get()";
                }
                registerEventHandler(extensionCode, pattern, handler);
            }
        },
        scheduleJob: {
            register: (definition) => {
                if (!extensionCode) {
                    throw "registering a schedule job requires an extension code, but none was provided to context.shared.get()";
                }
                registerExtensionScheduleJob(extensionCode, definition);
            }
        },
        backgroundJob: {
            register: (definition) => {
                if (!extensionCode) {
                    throw "registering a background job requires an extension code, but none was provided to context.shared.get()";
                }
                registerExtensionBackgroundJob(extensionCode, definition);
            }
        },
        editor: {
            card: (definition) => {
                if (!extensionCode) {
                    throw "registering a card of the editor requires an extension code, but none was provided to context.shared.get()";
                }
                registerEditorCard(extensionCode, definition);
            },
            pattern: (definition) => {
                if (!extensionCode) {
                    throw "registering a pattern of the editor requires an extension code, but none was provided to context.shared.get()";
                }
                registerEditorPattern(extensionCode, definition);
            },
            standalone: withoutEditorCardMarkData
        },
        cache: {
            session: emitter
        },
        // the settings of the app only - the config holds the keys and the password of the database as well, which
        // no listener and no extension needs (and a listener that sends its utility to the browser would leak)
        core: {
            app: config.app
        },
        email: {
            send: email.send,
            render: email.render,
            verify: email.connection.verify
        },
        engine: engine[target],
        locale: {
            localize: locale.localize.resource,
            isSupported: locale.request.isLocaleSupported,
            getCurrent: getLocaleCurrent,
            translate: function (term, value, translation) {
                return target === "backend"
                    ? translateBackend(term, getLocaleCurrent(), value, translation)
                    : translateFrontend(term, getLocaleCurrent(), value, translation);
            }
        },
        hook: getHookForExtension(extensionCode),
        session: sessionId
            ? {
                id: sessionId,
                getIssuer: function () {
                    const issuer = session.registry.getIssuer(
                        sessionId,
                        target
                    );
                    if (!issuer) {
                        throw "can not find session issuer";
                    }
                    return issuer;
                },
                getIssuerConfig: async function () {
                    const issuer = session.registry.getIssuer(
                        sessionId,
                        target
                    );
                    if (!issuer) {
                        throw "can not get session issuer";
                    }
                    switch (target) {
                        case "frontend": {
                            const issuerData = issuer.resource === "guest"
                                ? await database.guest.data.get(issuer.uuid)
                                // a member or a custom resource built on the member template
                                : await database.member.data.get(issuer.uuid, issuer.resource);
                            if (!issuerData) {
                                throw `unable to find ${issuer.resource} with uuid ${issuer.uuid}`
                            }
                            // with the initial values of the theme that the stored data lacks
                            return withConfigInit(issuer.resource === "guest" ? "guest" : "member", issuerData.data)
                        }
                        case "backend": {
                            const config = await database.user.config.get(
                                issuer.uuid
                            );
                            if (!config) {
                                throw "can not get config";
                            }
                            return config;
                        }
                    }
                },
                setIssuerConfig: async function (config) {
                    const issuer = session.registry.getIssuer(
                        sessionId,
                        target
                    );
                    if (!issuer) {
                        throw "can not get session issuer";
                    }
                    switch (target) {
                        case "frontend": {
                            switch (issuer.resource) {
                                case "guest":
                                    await hook["guest/set-data"](issuer.uuid, config);
                                    break;
                                default:
                                    // a member or a custom resource built on the member template
                                    await database.member.data.setData(issuer.uuid, config, issuer.resource);
                                    break;
                            }
                            break;
                        }
                        case "backend": {
                            await database.user.config.update(
                                issuer.uuid,
                                config as UserConfig
                            );
                            const cacheSession = core.cache.session.get(
                                sessionId,
                                "backend",
                                false
                            );
                            if (!cacheSession?.session.user) {
                                throw "no user object found in session";
                            }
                            cacheSession.session.user.config =
                                config as UserConfig;
                            if (
                                !cacheSession.session.issuer?.backend ||
                                cacheSession.session.issuer.backend
                                    .resource === "setup"
                            ) {
                                throw "no user object found as session issuer";
                            }
                            (
                                cacheSession.session.issuer["backend"] as User
                            ).config = config as UserConfig;
                            break;
                        }
                    }
                },
                resetIssuerConfig: async function () {
                    const issuer = session.registry.getIssuer(
                        sessionId,
                        target
                    );
                    if (!issuer) {
                        throw "no issuer found";
                    }
                    const cacheSession = core.cache.session.get(
                        sessionId,
                        "frontend",
                        false
                    );
                    if (!cacheSession) {
                        throw "no cache session found";
                    }
                    const sessionCacheResource =
                        cacheSession.session[
                        session.memberTemplate.getSessionSlot(issuer.resource) as
                        | SessionIssuerFrontend
                        | SessionIssuerBackend
                        ];
                    if (!sessionCacheResource) {
                        console.log("no session cache resource", issuer, cacheSession.session)
                        throw "no session cache resource";
                    }
                    const sessionCacheIssuer =
                        cacheSession.session.issuer?.[target];
                    if (!sessionCacheIssuer) {
                        throw "target session issuer not found.";
                    }
                    switch (target) {
                        case "backend":
                            if (
                                sessionCacheIssuer.resource === "setup" ||
                                "config" in sessionCacheIssuer === false
                            ) {
                                throw "cannot configure a 'setup' resource.";
                            }
                            await database[
                                issuer.resource as SessionIssuerBackend
                            ].config.reset(issuer.uuid);
                            const configUpdated = await database[issuer.resource as SessionIssuerBackend].config.get(issuer.uuid);
                            sessionCacheResource.config = configUpdated;
                            sessionCacheIssuer.config = configUpdated;
                            break;
                        case "frontend":
                            if (issuer.resource === "guest") {
                                await database.guest.data.setData(issuer.uuid, null);
                            } else {
                                // a member or a custom resource built on the member template
                                await database.member.data.setData(issuer.uuid, null, issuer.resource);
                            }
                            sessionCacheResource.data = null;
                            (sessionCacheIssuer as SessionIssuerResourceFrontend).data = null;
                            break;
                    }
                },
                setLocale: async function (localeRequested) {
                    if (
                        locale.request.isLocaleSupported(localeRequested) ===
                        false
                    ) {
                        throw `locale ${localeRequested} is not supported`;
                    }
                    const sessionData =
                        await database.session.data.getBySessionId(sessionId);
                    if (!sessionData) {
                        throw `can not find session data for session ${sessionId}`;
                    }
                    sessionData.data.locale = localeRequested;
                    await database.session.data.updateData(
                        sessionId,
                        sessionData.data
                    );
                    await core.cache.session.rebuild(target, sessionId, {
                        locale: localeRequested
                    });
                },
                setValue: async function (namespace, data) {
                    const sessionData =
                        await database.session.data.getBySessionId(sessionId);
                    if (!sessionData) {
                        throw `can not find session data for session ${sessionId}`;
                    }
                    sessionData.data[namespace] = data;
                    await database.session.data.updateData(
                        sessionId,
                        sessionData.data
                    );
                    await core.cache.session.rebuild(target, sessionId);
                }
            }
            : undefined
    };
}
