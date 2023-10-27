import { get } from "../../../core/cache/core.js";
import { get as contextExtensionGet } from "../../../core/context/extension.js";
const core = {
    cache: {
        core: {
            get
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

export default async function (sessionId, endpoint, method, options) {
    try {
        const cacheExtension = core.cache.core.get("extension");
        const result = {};
        for (const extensionItem of cacheExtension) {
            if (extensionItem.config.setting?.core?.api?.register?.[endpoint]) {
                if (!extensionItem.config.setting.core.api.register[endpoint][method]) {
                    throw `method ${method} not defined for api endpoint ${endpoint}`
                }
                const { 
                    method: methodExtension, 
                    id, 
                    async 
                } = extensionItem.config.setting.core.api.register[endpoint][method];
                const extensionObject = await extension.get(extensionItem.code);
                const contextExtension = await core.context.extension.get(extensionItem.code, sessionId);
                const responseData = async ? await extensionObject[methodExtension](options, null, contextExtension) : extensionObject[methodExtension](options, null, contextExtension);
                const obj = {};
                if (id) {
                    obj[id] = responseData
                }
                Object.assign(result, id ? obj : responseData)
            }
        }
        return result
    } catch(error) {
        throw error
    }
}