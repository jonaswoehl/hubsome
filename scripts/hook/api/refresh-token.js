import { remove, register, getByToken } from "../../database/token/data.js";
import { get, updateToken } from "../../database/api/data.js";
const database = {
    api: {
        data: {
            get,
            updateToken
        }
    },
    token: {
        data: {
            remove,
            register,
            getByToken
        }
    }
};

import { create as createToken } from "../../shared/token.js";
import { getResourceByKey, initializeResource } from "../../core/cache/core.js";
const shared = {
    token: {
        create: createToken
    }
};
import { rebuild } from "../../core/cache/session.js";
import { get as cacheCoreGet } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            get: cacheCoreGet
        },
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").API} apiData
 * @returns {Promise<import("@hubsome/types").API>} the updated api dataset taken from the core cache
 */
export default async function (apiData) {
    try {
        const { uuid } = apiData;
        const apiDataCurrent = await database.api.data.get(uuid);
        await database.token.data.remove(apiDataCurrent.token_uuid);
        const setting = core.cache.core.get("setting");
        const token = shared.token.create(setting.core.security.token.length);
        await database.token.data.register(
            {
                resource: "api",
                resource_uuid: apiData.uuid,
                type: "access",
                token
            },
            null
        );
        const { uuid: tokenUuid } = await database.token.data.getByToken(token);
        apiData.token_uuid = tokenUuid;
        await database.api.data.updateToken(apiData);
        for (const resource of ["api", "token"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("api", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
