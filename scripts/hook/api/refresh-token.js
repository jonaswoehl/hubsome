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
}
import { security } from "../../../config.js";
const config = {
    security
}
import { create as createToken } from "../../shared/token.js";
import { getResourceByKey, initializeDatabaseApi, initializeDatabaseToken } from "../../core/cache/core.js";
const shared = {
    token: {
        create: createToken
    }
}
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (apiData) {
    try {
        const {
            uuid
        } = apiData;
        const apiDataCurrent = await database.api.data.get(uuid);
        await database.token.data.remove(apiDataCurrent.token_uuid);
        const token = shared.token.create(config.security.token_length);
        await database.token.data.register("api", apiData.uuid, token, null, null);
        const { uuid: tokenUuid } = await database.token.data.getByToken(token);
        apiData.token_uuid = tokenUuid;
        await database.api.data.updateToken(apiData);
        await initializeDatabaseApi();
        await initializeDatabaseToken();
        await core.cache.session.rebuild();
        return getResourceByKey("api", "uuid", uuid)
    } catch(error) {
        throw error
    }
}