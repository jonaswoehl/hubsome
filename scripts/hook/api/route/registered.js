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

export default async function (sessionId, endpoint, method, options, externalCall) {
    try {
        const cacheExtension = core.cache.core.get("extension");
        let result = null;
        for (const extensionItem of cacheExtension) {
            if (extensionItem.config.setting?.core?.api?.register?.[endpoint]) {
                if (!extensionItem.config.setting.core.api.register[endpoint][method]) {
                    throw `method ${method} not defined for api endpoint ${endpoint}`
                }
                const { 
                    method: methodExtension, 
                    id, 
                    async,
                    internal
                } = extensionItem.config.setting.core.api.register[endpoint][method];
                if (internal && externalCall) {
                    throw new Status(403)
                }
                const extensionObject = await extension.get(extensionItem.code);
                const contextExtension = await core.context.extension.get(extensionItem.code, sessionId);
                const contextSession = sessionId ? core.cache.session.get(sessionId, externalCall ? "api" : "frontend") : null;
                const responseData = async ? await extensionObject[methodExtension](options, contextSession, contextExtension) : extensionObject[methodExtension](options, contextSession, contextExtension);
                if (id) {
                    result = {};
                    result[id] = responseData;
                } else {
                    result = responseData;
                }
            }
        }
        return result
    } catch(error) {
        throw error
    }
}