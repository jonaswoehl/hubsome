import { get } from "../../../core/cache/core.js";
import { get as contextExtensionGet } from "../../../core/context/extension.js";
import { get as contextSessionGet } from "../../../core/cache/session.js";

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
}
import { get as getExtension } from "../../../extension/index.js";
const extension = {
    get: getExtension
}

/**
 * 
 * @param {string} sessionId 
 * @param {string} endpoint 
 * @param {string} action 
 * @param {object} options 
 * @param {string} httpMethod 
 * @param {boolean} externalCall 
 * @returns 
 */
export default async function (sessionId, endpoint, action, options, httpMethod, externalCall) {
    try {
        if (!httpMethod) {
            httpMethod = "GET"
        }
        httpMethod = httpMethod.toLowerCase();
        if (httpMethod === "post" && options) {
            if (typeof options !== "object" || Array.isArray(options)) {
                throw "request body must be of type object"
            }
            if (/{"type":"Buffer","data":\[.*?\]/gm.test(JSON.stringify(options))) {
                for (const item of Object.values(options)) {
                    checkItemForBuffer(item, function (object, key, value) {
                        object[key] = Buffer.from(new Uint8Array(value.data))
                    })
                }
                function checkItemForBuffer(item, callback) {
                    if (!item) {
                        return
                    }
                    if (Array.isArray(item)) {
                        for (const arrayItem of item) {
                            checkItemForBuffer(arrayItem, callback)
                        }
                        return
                    }
                    if (typeof item !== "object") {
                        return
                    }
                    for (const key in item) {
                        if (item[key] && typeof item[key] === "object" && Object.keys(item[key]).length === 2 && item[key].type && item[key].type === "Buffer" && item[key].data) {
                            callback.apply(this, [item, key, item[key]]);
                        }
                        if (item[key] !== null && typeof (item[key]) == "object") {
                            checkItemForBuffer(item[key], callback);
                        }
                    }
                }
            }
        }
        const cacheExtension = core.cache.core.get("extension");
        let result = null;
        for (const extensionItem of cacheExtension) {
            if (!extensionItem.config.setting?.core?.api?.register?.[endpoint]) {
                continue
            }
            if (!extensionItem.config.setting.core.api.register[endpoint][action]) {
                throw new Status(404, `action ${action} not defined for api endpoint ${endpoint}`)
            }
            const { 
                callback,
                method, 
                id, 
                async,
                internal
            } = extensionItem.config.setting.core.api.register[endpoint][action];
            if (method.toLowerCase() !== httpMethod) {
                throw new Status(404, `no ${httpMethod} api ${action} action found for endpoint ${endpoint}`)
            }
            if (internal && externalCall) {
                throw new Status(403)
            }
            const extensionObject = await extension.get(extensionItem.code);
            const contextExtension = await core.context.extension.get(extensionItem.code, sessionId);
            const contextSession = sessionId ? core.cache.session.get(sessionId, externalCall ? "api" : "frontend") : null;
            const responseData = async ? await extensionObject[callback](options, contextSession, contextExtension) : extensionObject[callback](options, contextSession, contextExtension);
            if (id) {
                result = {};
                result[id] = responseData;
            } else {
                result = responseData;
            }
        }
        return result
    } catch(error) {
        throw error
    }
}