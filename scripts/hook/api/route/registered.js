import { get } from "../../../core/cache/core.js";
import { get as contextExtensionGet } from "../../../core/context/extension.js";
import { get as contextSessionGet } from "../../../core/cache/session.js";
import { processData } from "./process-result.js";

import { Status } from "../../../shared/status.js";

const core = {
    cache: {
        core: {
            get
        },
        session: {
            get: contextSessionGet
        }
    },
    context: {
        extension: {
            get: contextExtensionGet
        }
    }
};
import { get as getExtension } from "../../../extension/index.js";
const extension = {
    get: getExtension
};

/**
 * allows the execution of externally registered api routes
 * @param {import("@hubsome/types").SessionId | null} sessionId
 * @param {string} endpoint the first parameter after the /api namespace: https://{{app_url}}/api/{{endpoint}}/{{action}}
 * @param {string} action the second parameter after the /api namespace: https://{{app_url}}/api/{{endpoint}}/{{action}}
 * @param {object} [options] the query paramters for get requests or the body for post requests
 * @param {import("@hubsome/types").HTTPMethod} [httpMethod]
 * @param {boolean} [externalCall] wether the route was called via an http request or internally via hook or helper
 * @returns {Promise<object | null>} the result of the external script
 */
export default async function (
    sessionId,
    endpoint,
    action,
    options,
    httpMethod,
    externalCall
) {
    try {
        if (!httpMethod) {
            httpMethod = "get";
        }
        if (httpMethod === "post" && options) {
            if (typeof options !== "object" || Array.isArray(options)) {
                throw "request body must be of type object";
            }
            if (
                /{"type":"Buffer","data":\[.*?\]/gm.test(
                    JSON.stringify(options)
                )
            ) {
                for (const item of Object.values(options)) {
                    /**
                     * recursively checks an element if it is a converted buffer to re-convert it
                     * @param {*} item
                     * @param {function} callback
                     */
                    function checkItemForBuffer(item, callback) {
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
                    checkItemForBuffer(item, function (object, key, value) {
                        object[key] = Buffer.from(new Uint8Array(value.data));
                    });
                }
            }
        }
        const cacheExtension = core.cache.core.get("extension");
        let result = null;
        for (const extensionItem of cacheExtension) {
            if (
                !extensionItem.config.setting?.core?.api?.register?.[endpoint]
            ) {
                continue;
            }
            if (
                !extensionItem.config.setting.core.api.register[endpoint][
                    action
                ]
            ) {
                throw new Status(
                    404,
                    `action ${action} not defined for api endpoint ${endpoint}`
                );
            }
            const { callback, method, id, async, internal } =
                extensionItem.config.setting.core.api.register[endpoint][
                    action
                ];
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
    } catch (error) {
        throw error;
    }
}
