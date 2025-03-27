import { create } from "../../database/script/data.js";
const database = {
    script: {
        data: {
            create
        }
    }
};
import { getResourceByKey, addResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
    }
};

/**
 *
 * @param {import("@hubsome/types").Script} scriptData
 * @returns {Promise<import("@hubsome/types").Script>}
 */
export default async function (scriptData) {
    try {
        const uuid = shared.uuid.create();
        scriptData.uuid = uuid;
        await database.script.data.create(scriptData);
        await addResource("script", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("script", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
