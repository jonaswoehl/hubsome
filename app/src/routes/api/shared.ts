import type {
    API,
    Environment,
    ResourceIdentifier,
    SessionId,
    HTTPRequest,
    HTTPResponse,
    Extension,
    ResourceTable,
    HTTPMethod,
    ResourceBase
} from "@types";

import core from "@src/scripts/core/index.js";
import * as extension from "@src/scripts/extension/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import database from "@src/scripts/database/index.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import { StatusError, toStatus } from "@src/scripts/shared/status.js";
import { getMemberTokenSessionKey } from "@src/scripts/route/context.js";

/** the routes that answer api keys only - a member token gets a 403 there, and the member api (batch, change feed) leaves them out */
export const routeApiOnly = ["status", "media", "linkage", "article", "order", "backup"];

/**
 * verifies a `Bearer` authorization header against the token/api resources and
 * returns the associated, active API resource
 */
export async function authenticateBearerToken(
    authorizationHeader: string | undefined
): Promise<API> {
    if (!authorizationHeader) {
        throw new shared.status.Status(
            401,
            "no authorization header provided"
        );
    }
    if (authorizationHeader.split(" ")[0] !== "Bearer") {
        throw new shared.status.Status(401, "token must be provided as Bearer");
    }
    const token = authorizationHeader.split(" ").at(1);
    if (!token) {
        throw new shared.status.Status(
            401,
            "token not found in authorization header"
        );
    }
    // looked up by its hash - an access token is not stored in plain text
    const tokenData = hook["token/access/verify"](token);
    // a member token opens what the member access rules allow, never what an api key does
    if (!tokenData || tokenData.resource !== "api") {
        throw new shared.status.Status(403, "token not found for resource");
    }
    const apiData = core.cache.core.getResourceByKey<API>(
        "api",
        "uuid",
        tokenData.resource_uuid
    );
    if (!apiData.active) {
        throw new shared.status.Status(403, "token suspended");
    }
    return apiData;
}

/** the member a member token belongs to - see `authenticateBearer` */
export type BearerMember = {
    /** `member` or a custom resource on the member template */
    resource: ResourceIdentifier;
    uuid: string;
    token_uuid: string;
    /** the session cache the requests of this token are answered from - see `getMemberToken` in scripts/route/context.ts */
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
    const token = authorizationHeader?.startsWith("Bearer ") ? authorizationHeader.slice(7).trim() : null;
    if (!token) {
        throw new shared.status.Status(401, "token must be provided as Bearer");
    }
    const tokenData = hook["token/access/verify"](token);
    if (!tokenData) {
        throw new shared.status.Status(403, "token not found for resource");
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
        throw new shared.status.Status(403, "token not found for resource");
    }
    const member = (core.cache.core.get(tokenData.resource as string) as unknown as { uuid: string; active?: boolean }[] | null)
        ?.find(item => item.uuid === tokenData.resource_uuid);
    if (!member || member.active === false) {
        throw new shared.status.Status(403, "token suspended");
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
        const cacheExtension = core.cache.core.get<Extension>("extension");
        for (const extensionItem of cacheExtension) {
            try {
                if (
                    !extensionItem.config.setting?.core?.api?.extend?.[
                    resource as ResourceTable
                    ]
                ) {
                    throw "no methods available";
                }
                const extensionObject = await extension.get(extensionItem.code);
                const contextExtension = await core.context.extension.get(
                    extensionItem.code,
                    sessionId
                );
                for (const extendItem of extensionItem.config.setting.core.api
                    .extend[resource as ResourceTable]) {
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
 * applies global modifactions such as filtering, if provided via reserverd keywords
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
        data,
        req.query,
        res.locals.execution_start
    );
    return res.status(200).json(result);
}
