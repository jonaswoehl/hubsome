import { get, remove } from "../../database/script/data.js";
import { removeResource } from "../../database/resource_has_resource/all.js";
const database = {
    script: {
        data: {
            get,
            remove
        }
    },
    resource_has_resource: {
        all: {
            removeResource
        }
    }
};

import { initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} scriptUuid
 * @returns {Promise<void>}
 */
export default async function (scriptUuid) {
    try {
        const scriptData = await database.script.data.get(scriptUuid);
        if (!scriptData) {
            throw `script with uuid ${scriptUuid} not found`;
        }
        await database.script.data.remove(scriptUuid);
        await database.resource_has_resource.all.removeResource(
            "script",
            scriptUuid
        );
        for (const resource of ["cookie", "script"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
