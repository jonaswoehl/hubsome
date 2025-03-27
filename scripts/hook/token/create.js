import { register } from "../../database/token/data.js";
const database = {
    token: {
        data: {
            register
        }
    }
};

import { rebuild } from "../../core/cache/session.js";
import {
    getResourceByKey,
    initializeResource,
    addResource
} from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey,
            initializeResource,
            addResource
        },
        session: {
            rebuild
        }
    }
};
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").Token} tokenData
 * @param {number} [validity]
 * @returns {Promise<import("@hubsome/types").Token>}
 */
export default async function (tokenData, validity) {
    try {
        let length;
        switch (tokenData.type) {
            case "signin":
            case "preview":
            default:
                length = 20;
                break;
        }
        tokenData.token = shared.token.create(length);
        tokenData.uuid = shared.uuid.create();
        await database.token.data.register(tokenData);
        core.cache.core.addResource("token", tokenData.uuid);
        await core.cache.core.initializeResource("token");
        await core.cache.session.rebuild("backend");
        return core.cache.core.getResourceByKey(
            "token",
            "uuid",
            tokenData.uuid
        );
    } catch (error) {
        throw error;
    }
}
