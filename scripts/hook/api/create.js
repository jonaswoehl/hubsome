import { create } from "../../database/api/data.js";
import { register, getByToken } from "../../database/token/data.js";
import { create as createEvent } from "../../database/event/data.js";
const database = {
    api: {
        data: {
            create
        }
    },
    event: {
        data: {
            create: createEvent
        }
    },
    token: {
        data: {
            register,
            getByToken
        }
    }
};

import { create as createToken } from "../../shared/token.js";
import { create as createUuid } from "../../shared/uuid.js";
const shared = {
    token: {
        create: createToken
    },
    uuid: {
        create: createUuid
    }
};
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeResource } from "../../core/cache/core.js";
import { get } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            get
        },
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").API} apiData
 * @returns {Promise<API>} the created dataset taken from the core cache
 */
export default async function (apiData) {
    try {
        const uuid = shared.uuid.create();
        apiData.uuid = uuid;
        const setting = core.cache.core.get("setting");
        const token = shared.token.create(setting.core.security.token.length);
        await database.token.data.register(
            {
                resource: "api",
                resource_uuid: uuid,
                type: "access",
                token
            },
            null
        );
        const { uuid: tokenUuid } = await database.token.data.getByToken(token);
        apiData.token_uuid = tokenUuid;
        await database.api.data.create(apiData);
        for (const resource of ["api", "token"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("api", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
