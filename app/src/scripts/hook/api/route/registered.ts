import type { Extension, HTTPMethod, SessionId } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { processData } from "./process-result.js";

import { Status } from "@src/scripts/shared/status.js";

import * as extension from "@src/scripts/extension/index.js";

/**
 * allows the execution of externally registered api routes
 */
export default async function (
    sessionId: SessionId | null,
    /** the first parameter after the /api namespace: https://{{app_url}}/api/{{endpoint}}/{{action}} */
    endpoint: string,
    /** the second parameter after the /api namespace: https://{{app_url}}/api/{{endpoint}}/{{action}} */
    action: string,
    /** the query paramters for get requests or the body for post requests */
    options?: Record<string, any> | null,
    httpMethod?: HTTPMethod,
    /** wether the route was called via an http request or internally via hook or helper */
    externalCall?: boolean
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
    const cacheExtension = core.cache.core.get<Extension>("extension");
    if (!cacheExtension) {
        return null;
    }
    let result: Record<string, any> | null = null;
    for (const extensionItem of cacheExtension) {
        if (!extensionItem.config.setting?.core?.api?.register?.[endpoint]) {
            continue;
        }
        if (!extensionItem.config.setting.core.api.register[endpoint][action]) {
            throw new Status(
                404,
                `action ${action} not defined for api endpoint ${endpoint}`
            );
        }
        const { callback, method, id, async, internal } =
            extensionItem.config.setting.core.api.register[endpoint][action];
        if (method.toLowerCase() !== httpMethod) {
            throw new Status(
                404,
                `no ${httpMethod} api ${action} action found for endpoint ${endpoint}`
            );
        }
        if (internal && externalCall) {
            throw new Status(403);
        }
        const extensionObject = await extension.get(extensionItem.code);
        const contextExtension = await core.context.extension.get(
            extensionItem.code,
            sessionId
        );
        const contextSession = sessionId
            ? core.cache.session.get(
                  sessionId,
                  externalCall ? "api" : "frontend"
              )
            : null;
        const responseData = async
            ? await extensionObject[callback](
                  options,
                  contextSession,
                  contextExtension
              )
            : extensionObject[callback](
                  options,
                  contextSession,
                  contextExtension
              );
        const dataProcessed = processData(responseData, options);
        if (id) {
            result = {};
            result[id] = dataProcessed;
        } else {
            result = dataProcessed;
        }
    }
    return result;
}
