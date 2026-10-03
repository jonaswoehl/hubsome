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
    ResourceBase,
    SharedTemplate,
    Token
} from "@types";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import * as extension from "@src/scripts/extension/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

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
    try {
        await database.token.data.verify(token);
    } catch (error) {
        throw new shared.status.Status(403, error as string);
    }
    const tokenData = core.cache.core.getResourceByKey<Token>(
        "token",
        "token",
        token
    );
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

export function filterInternalProperty(
    apiData: API,
    resourceData: SharedTemplate
) {
    if (!resourceData) {
        return;
    }
    // properties that are not part of the database structure but are created from core scripts
    const internalProperty = [
        "id",
        "_resource",
        "field",
        "updated_by",
        "created_by"
    ];
    for (const property of internalProperty) {
        if (property in resourceData === false) {
            continue;
        }
        delete resourceData[property];
    }
    if (!apiData.config.property.exclude) {
        return;
    }
    filterKeys(resourceData);

    /**
     *
     */
    function filterKeys(item: any) {
        if (typeof item !== "object") {
            return;
        }
        for (const property in item) {
            if (
                apiData.config.property.exclude?.some(
                    function (internalPropertyItem) {
                        return (
                            internalPropertyItem == property ||
                            internalProperty.some(function (item) {
                                return item == property;
                            })
                        );
                    }
                )
            ) {
                delete item[property];
            } else {
                if (typeof item[property] !== "object") {
                    continue;
                }
                filterInternalProperty(apiData, item[property]);
            }
        }
    }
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
        const result = await hook["api/route/registered"](
            res.locals.session.api ?? null,
            res.locals.session.api?.uuid ?? null,
            req.path,
            options,
            req.method.toLowerCase() as HTTPMethod,
            true,
            res.locals.trusted_frontend ?? false
        );
        return sendResponse(req, res, result);
    } catch (error) {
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
