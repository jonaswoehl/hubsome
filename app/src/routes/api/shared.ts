import type {
    API,
    Environment,
    ResourceIdentifier,
    SessionId,
    HTTPRequest,
    HTTPResponse,
    Extension,
    HTTPMethod
} from "@types";

import core from "@src/scripts/core/index.js";
import * as extension from "@src/scripts/extension/index.js";
import hook from "@src/scripts/hook/index.js";
import database from "@src/scripts/database/index.js";
import { findActiveMember, isMemberTemplate } from "@src/scripts/session/member-template.js";
import { withoutEditorCardMarkData } from "@src/scripts/editor/card-asset.js";
import { StatusError, toStatus } from "@src/scripts/shared/status.js";
import { getMemberTokenSessionKey } from "@src/scripts/route/context.js";
import { apiNativeResource, apiNativeResourceAdmin, getApiNativeResource, type ApiNativeAction } from "@src/scripts/api/native.js";
import { apiVersionCurrent, apiVersionSupported, toApiVersion, toVersionRequest, toVersionResponse } from "@src/scripts/api/version.js";
import { assertApiNativeAccess, getApiMember } from "@src/scripts/api/guard.js";
import type { NextFunction } from "express";

/** the routes that answer api keys only - a member token gets a 403 there, and the member api (batch, change feed) leaves them out */
export const routeApiOnly = ["status", "media", "linkage", "order", "backup", ...apiNativeResourceAdmin];

/**
 * the token of a `Bearer` authorization header - throws (401) for none, another scheme or one without a token
 */
export function readBearerToken(authorizationHeader: string | undefined): string {
    if (!authorizationHeader) {
        throw new StatusError(401, "authorization_missing", "no authorization header provided");
    }
    const [scheme, token] = authorizationHeader.trim().split(/\s+/);
    if (scheme !== "Bearer") {
        throw new StatusError(401, "authorization_missing", "token must be provided as Bearer");
    }
    if (!token) {
        throw new StatusError(401, "authorization_missing", "token not found in authorization header");
    }
    return token;
}

/**
 * throws (403) for an api key without the permission to read - without it every request of the key is rejected
 */
export function assertApiRead(apiData: API): void {
    if (!apiData.config?.access?.permission?.read) {
        throw new StatusError(403, "permission_missing", "permission for action 'read' not found");
    }
}

/**
 * the member an api key acts for (`getApiMember`) - it has to exist and be active, else the key is refused (403)
 */
export function getApiMemberActive(apiData: API): ReturnType<typeof getApiMember> {
    const member = getApiMember(apiData);
    if (member && !findActiveMember(member.resource, member.uuid)) {
        throw new StatusError(403, "member_suspended", `the member the api key acts for (${member.resource} ${member.uuid}) does not exist or is suspended`);
    }
    return member;
}

/**
 * verifies a `Bearer` authorization header against the token/api resources and
 * returns the associated, active API resource
 */
export async function authenticateBearerToken(
    authorizationHeader: string | undefined
): Promise<API> {
    const token = readBearerToken(authorizationHeader);
    // looked up by its hash - an access token is not stored in plain text
    const tokenData = hook["token/access/verify"](token);
    // a member token opens what the member access rules allow, never what an api key does
    if (!tokenData || tokenData.resource !== "api") {
        throw new StatusError(403, "token_invalid", "token not found for resource");
    }
    const apiData = core.cache.core.getResourceByKey<API>(
        "api",
        "uuid",
        tokenData.resource_uuid
    );
    if (!apiData.active) {
        throw new StatusError(403, "token_suspended", "token suspended");
    }
    return apiData;
}

/** the member a member token belongs to - see `authenticateBearer` */
export type BearerMember = {
    /** `member` or a custom resource on the member template */
    resource: ResourceIdentifier;
    uuid: string;
    token_uuid: string;
    /** the session cache the requests of this token are answered from - see `getMemberToken` */
    session_key: SessionId;
};

/** when a token was last noted as used - written at most once a minute per token */
const tokenTouched = new Map<string, number>();

/**
 * verifies a `Bearer` authorization header against every access token: an api key gives the active api, a member
 * token the active member it belongs to
 */
export async function authenticateBearer(
    authorizationHeader: string | undefined
): Promise<{ api: API; member?: never } | { member: BearerMember; api?: never }> {
    const tokenData = hook["token/access/verify"](readBearerToken(authorizationHeader));
    if (!tokenData) {
        throw new StatusError(403, "token_invalid", "token not found for resource");
    }
    const touchedAt = tokenTouched.get(tokenData.uuid) ?? 0;
    if (Date.now() - touchedAt > 60_000) {
        tokenTouched.set(tokenData.uuid, Date.now());
        database.token.data.touch(tokenData.uuid).catch(error => console.error("can not note the use of a token", error));
    }
    if (tokenData.resource === "api") {
        return { api: await authenticateBearerToken(authorizationHeader) };
    }
    if (!isMemberTemplate(tokenData.resource)) {
        throw new StatusError(403, "token_invalid", "token not found for resource");
    }
    const member = findActiveMember<{ uuid: string }>(tokenData.resource, tokenData.resource_uuid);
    if (!member) {
        throw new StatusError(403, "token_suspended", "token suspended");
    }
    return {
        member: {
            resource: tokenData.resource,
            uuid: member.uuid,
            token_uuid: tokenData.uuid,
            session_key: getMemberTokenSessionKey(tokenData.uuid)
        }
    };
}

/**
 * gets a string representing the execution time in ms with an accuracy of two digits
 */
export function getExecutionTime(referenceTimestamp?: number): string {
    if (!referenceTimestamp) {
        return "failed to calculate"
        // throw "no reference timestamp provided";
    }
    return `${(performance.now() - referenceTimestamp).toFixed(2)} ms`;
}

export async function extendExtensionData(
    resourceData: any,
    resource: ResourceIdentifier,
    options: any,
    sessionId: SessionId,
    target?: Environment
): Promise<object> {
    try {
        // null on an instance without extensions
        const cacheExtension = core.cache.core.get<Extension>("extension") ?? [];
        for (const extensionItem of cacheExtension) {
            try {
                const extendAll = extensionItem.config.setting?.core?.api?.extend?.[resource];
                if (!extendAll) {
                    throw "no methods available";
                }
                const extensionObject = await extension.get(extensionItem.code);
                const contextExtension = await core.context.extension.get(
                    extensionItem.code,
                    sessionId
                );
                for (const extendItem of extendAll) {
                    try {
                        if (extendItem.async) {
                            resourceData[extendItem.id] = await extensionObject[
                                extendItem.callback
                            ](
                                options,
                                core.cache.session.get(
                                    sessionId,
                                    target ?? "frontend"
                                ),
                                contextExtension
                            );
                        } else {
                            resourceData[extendItem.id] = extensionObject[
                                extendItem.callback
                            ](
                                options,
                                core.cache.session.get(
                                    sessionId,
                                    target ?? "frontend"
                                ),
                                contextExtension
                            );
                        }
                        if (
                            extendItem.property?.exclude &&
                            Array.isArray(extendItem.property.exclude)
                        ) {
                            for (const excludeItem of extendItem.property
                                .exclude) {
                                if (
                                    excludeItem in resourceData[extendItem.id]
                                ) {
                                    delete resourceData[extendItem.id][
                                        excludeItem
                                    ];
                                }
                            }
                        }
                    } catch (error) {
                        resourceData[extendItem.id] = null;
                    }
                }
            } catch (error) { }
        }
        return resourceData;
    } catch (error) {
        throw error;
    }
}

export async function registerExtensionData(
    req: HTTPRequest,
    res: HTTPResponse
): Promise<HTTPResponse> {
    try {
        // if (!res.locals.session.api) {
        //     throw "no api found in session";
        // }
        // every method that may carry a payload gets its body merged in
        const options = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method)
            ? {
                ...req.body,
                ...req.query
            }
            : req.query;
        // a member token is answered like the signed-in member in the browser - from its own session context
        const member = res.locals.member_access as BearerMember | undefined;
        const trustedFrontend = Boolean(member) || (res.locals.trusted_frontend ?? false);
        const result = await hook["api/route/registered"](
            res.locals.session.api ?? null,
            member ? member.session_key : trustedFrontend ? req.sessionID : res.locals.session.api?.uuid ?? null,
            req.path,
            options,
            req.method.toLowerCase() as HTTPMethod,
            true,
            trustedFrontend
        );
        return sendResponse(req, res, result);
    } catch (error) {
        // for a member token: a status of the extension (`utility.status`) keeps its code and reason, a text it throws
        // is meant for the member (it translates it) - anything else is an error of the instance and not shown
        if (res.locals.member_access) {
            const status = toStatus(error);
            if (status.code >= 500) {
                console.trace(error);
            }
            return res.status(status.code).json({
                status: "error",
                time: getExecutionTime(res.locals.execution_start),
                error: status.message,
                code: status.reason,
                ...(status.data !== undefined ? { data: status.data } : {})
            });
        }
        // a status of the extension (`utility.status`) keeps its code for every caller - a bad request is no
        // error of the instance
        if (error instanceof StatusError) {
            return res.status(error.code).json({
                status: "error",
                time: getExecutionTime(res.locals.execution_start),
                error: error.message,
                code: error.reason,
                ...(error.data !== undefined ? { data: error.data } : {})
            });
        }
        return res.status(500).json({
            status: "error",
            time: getExecutionTime(res.locals.execution_start),
            error
        });
    }
}

type SendResponseOptions = {
    /** overwrite the execution start in res.locals.execution_start from custom metrics */
    execution_start: number;
};

/**
 * sends the respond of an API route to the requesting client
 * applies global modifactions such as filtering, if provided via reserverd keywords. html comes without the marks of its
 * cards, also from an endpoint of an extension
 */
export function sendResponse(
    req: HTTPRequest,
    res: HTTPResponse,
    data: any
): HTTPResponse {
    if (!res.locals.execution_start) {
        throw "can not determine execution start";
    }
    const result = hook["api/route/process-result"](
        withoutEditorCardMarkData(data),
        req.query,
        res.locals.execution_start
    );
    return sendJson(res, 200, result);
}

/**
 * every json answer of the api goes out here
 */
export function sendJson(res: HTTPResponse, status: number, body: object): HTTPResponse {
    const version = res.locals.api_version ?? apiVersionCurrent;
    return res.status(status).json(toVersionResponse(body as Record<string, unknown>, { version, resource: res.locals.api_resource ?? null, status }));
}

/** 
 * the body of a request as the routes take it - lifted from the version the client asked for 
 */
export function toRequestOfVersion(req: HTTPRequest<any>, res: HTTPResponse): void {
    if (req.body === undefined) {
        return;
    }
    req.body = toVersionRequest(req.body, {
        version: res.locals.api_version ?? apiVersionCurrent,
        resource: res.locals.api_resource ?? null
    });
}

/** 
 * the routes of hubsome under /api - what a version change may touch (an extension's or custom resource's not) 
 */
const apiResourceCore = new Set([...apiNativeResource.map(item => item.code), "backup", "order", "status", "media", "linkage"]);

/**
 * mark the request with the applicable api version
 */
export function routeApiVersion(version: number) {
    return function (req: HTTPRequest, res: HTTPResponse, next: NextFunction): HTTPResponse | void {
        const segment = req.path.split("/").filter(Boolean).at(0);
        const named = toApiVersion(segment);
        if (named !== null) {
            const served = apiVersionSupported.includes(named);
            return res.status(404).json({
                status: "error",
                error: served
                    ? `the version is named once, right after /api (/api/${segment}/…)`
                    : `version ${segment} of the api is not offered - one of ${apiVersionSupported.map(item => `v${item}`).join(", ")}`,
                code: served ? "not_found" : "version_not_offered"
            });
        }
        res.locals.api_version = version;
        res.locals.api_resource = segment && apiResourceCore.has(segment) ? segment : null;
        res.setHeader("API-Version", String(version));
        next();
    };
}

/**
 * answers an error of an api route
 */
export function sendError(res: HTTPResponse, error: unknown): HTTPResponse {
    const status = toStatus(error);
    if (status.code >= 500) {
        console.trace(error);
    }
    return sendJson(res, status.code, {
        status: "error",
        time: getExecutionTime(res.locals.execution_start),
        error: status.message,
        code: status.reason
    });
}

/**
 * a route only a regular api request reaches
 * hands the key to the handler and answers with what it returns, or with the status of what it throws (see `sendError`)
 */
export function handleApi<P = Record<string, string>>(
    handler: (apiData: API, req: HTTPRequest<P>, res: HTTPResponse) => Promise<unknown> | unknown
) {
    return async function (req: HTTPRequest<P>, res: HTTPResponse): Promise<HTTPResponse> {
        try {
            if (!res.locals.session.api) {
                throw new StatusError(401, "api_required", "the route is open to api requests with token only");
            }
            toRequestOfVersion(req, res);
            return sendResponse(req as HTTPRequest, res, await handler(res.locals.session.api, req, res));
        } catch (error) {
            return sendError(res, error);
        }
    };
}

/**
 * a route of a native resource with a router of its own (settings, themes): checks the api key and its permission
 * for the action (see `assertApiNativeAccess`), then answers with what the handler returns. member tokens and the
 * instance's own pages go on to the member api and the extensions
 */
export function handleApiNative(
    code: string,
    action: ApiNativeAction,
    handler: (req: HTTPRequest<any>, res: HTTPResponse) => Promise<unknown> | unknown
) {
    return async function (req: HTTPRequest<any>, res: HTTPResponse, next: NextFunction): Promise<HTTPResponse | void> {
        if (!res.locals.session.api) {
            next();
            return;
        }
        try {
            const native = getApiNativeResource(code);
            if (!native) {
                throw new StatusError(404, "not_found", `${code} is not served`);
            }
            assertApiNativeAccess(res.locals.session.api, native, action);
            toRequestOfVersion(req, res);
            return sendResponse(req, res, await handler(req, res));
        } catch (error) {
            return sendError(res, error);
        }
    };
}
