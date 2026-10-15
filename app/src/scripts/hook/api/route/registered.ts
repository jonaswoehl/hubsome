import type { API, Extension, HTTPMethod, SessionId } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { processData } from "./process-result.js";

import { Status } from "@src/scripts/shared/status.js";

import * as extension from "@src/scripts/extension/index.js";
import {
    getApiCustomEndpointAction,
    getApiCustomEndpointResourceKey,
    matchApiCustomEndpoint
} from "@src/scripts/theme/active.js";

/**
 * allows the execution of externally registered api routes
 */
export default async function (
    apiData: API | null,
    sessionId: SessionId | null,
    /** the request path relative to /api, e.g. "/resource/action/:identifier" - matched against the path */
    path: string,
    /** the query paramters for get requests or the body for post requests */
    options?: Record<string, any> | null,
    httpMethod?: HTTPMethod,
    /** wether the route was called via an http request or internally via hook or helper */
    externalCall?: boolean,
    /** wether an external http call came from a same-origin frontend fetch() (trusted, like the helper) rather than an arbitrary external caller */
    trustedFrontend?: boolean
): Promise<Record<string, any> | null> {
    if (!httpMethod) {
        httpMethod = "get";
    }
    if (httpMethod === "post" && options) {
        if (typeof options !== "object" || Array.isArray(options)) {
            throw "request body must be of type object";
        }
        if (/{"type":"Buffer","data":\[.*?\]/gm.test(JSON.stringify(options))) {
            for (const item of Object.values(options)) {
                /**
                 * recursively checks an element if it is a converted buffer to re-convert it
                 */
                function checkItemForBuffer(
                    this: any,
                    item: any,
                    callback: Function
                ) {
                    if (!item) {
                        return;
                    }
                    if (Array.isArray(item)) {
                        for (const arrayItem of item) {
                            checkItemForBuffer(arrayItem, callback);
                        }
                        return;
                    }
                    if (typeof item !== "object") {
                        return;
                    }
                    for (const key in item) {
                        if (
                            item[key] &&
                            typeof item[key] === "object" &&
                            Object.keys(item[key]).length === 2 &&
                            item[key].type &&
                            item[key].type === "Buffer" &&
                            item[key].data
                        ) {
                            callback.apply(this, [item, key, item[key]]);
                        }
                        if (
                            item[key] !== null &&
                            typeof item[key] == "object"
                        ) {
                            checkItemForBuffer(item[key], callback);
                        }
                    }
                }
                checkItemForBuffer(
                    item,
                    function (
                        object: Record<string, any>,
                        key: string,
                        value: Record<string, any>
                    ) {
                        object[key] = Buffer.from(new Uint8Array(value.data));
                    }
                );
            }
        }
    }
    const customEndpoint = matchApiCustomEndpoint(httpMethod, path);
    if (!customEndpoint) {
        return null;
    }
    const { definition, param } = customEndpoint;
    // "internal" endpoints may only be reached from a trusted source: the
    // {{#api}} helper (externalCall === false), a same-origin frontend
    // fetch() (trustedFrontend), or - if restricted - a request that
    // already passed bearer authentication upstream (res.locals.restricted
    // gates that before this hook ever runs, so reaching here for a
    // restricted endpoint means it was either trustedFrontend or bearer-
    // authenticated). Only an unrestricted, untrusted external call has no
    // authentication to fall back on, so that's the one case left to block.
    if (
        definition.internal &&
        externalCall &&
        !trustedFrontend &&
        !definition.restricted
    ) {
        throw new Status(403);
    }
    const resourceKey = getApiCustomEndpointResourceKey(definition);
    if (apiData) {
        const action = getApiCustomEndpointAction(httpMethod);
        if (!apiData.config.resource[resourceKey]?.permission[action]) {
            throw `permission for action '${action}' on resource '${resourceKey}' not found`;
        }
    }
    const extensionItem = core.cache.core.get<Extension>("extension")?.find(item => item.uuid === definition.extension_uuid);
    if (!extensionItem) {
        return null;
    }
    const extensionObject = await extension.get(extensionItem.code);
    const contextExtension = await core.context.extension.get(
        extensionItem.code,
        sessionId
    );
    const contextSession = sessionId
        ? core.cache.session.get(sessionId, externalCall && !trustedFrontend ? "api" : "frontend")
        : null;
    // named path segments (e.g. ":uuid") are merged in alongside the query/body options
    const optionsWithParam = { ...options, ...param };
    // distinguish, wether a custom api definition was provided via a hook or as json extension config
    const callback =
        typeof definition.callback === "function"
            ? definition.callback
            : extensionObject[definition.callback];
    const responseData = await callback(
        optionsWithParam,
        contextSession,
        contextExtension
    );
    let dataProcessed = processData(responseData, optionsWithParam);
    // requests authenticated with an api key only receive the properties allowed by its settings
    // the internal properties are kept, since the extension decides on the shape of its response
    if (apiData) {
        dataProcessed = hook["utility/filter-internal-property"](dataProcessed, apiData, {
            resource: resourceKey,
            internal: false
        });
    }
    if (definition.id) {
        return { [definition.id]: dataProcessed };
    }
    return dataProcessed;
}
