import { update } from "../../database/script/data.js";
import {
    update as resourceHasResourceUpdate,
    updateExtendableResources
} from "../../database/resource_has_resource/all.js";
const database = {
    script: {
        data: {
            update
        }
    },
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
        }
    }
};
import {
    initializeResource,
    getResourceByKey,
    updateResource
} from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { extendableResources } from "../../database/script/shared.js";

/**
 *
 * @param {import("@hubsome/types").Script} scriptData
 * @returns {Promise<import("@hubsome/types").Script>}
 */
export default async function (scriptData) {
    try {
        const { uuid } = scriptData;
        await database.script.data.update(scriptData);
        await updateExtendableResources(
            "script",
            scriptData,
            extendableResources
        );
        await updateResource("script", uuid);
        for (const resource of ["cookie", "page"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("script", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
