import { get, remove } from "../../database/member/data.js";
const database = {
    member: {
        data: {
            get,
            remove
        }
    }
};

import { initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import deleteForResource from "../file/media/delete-for-resource.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode in case a custom resource based on the member template should be deleted
 * @returns {Promise<void>}
 */
export default async function (uuid, resourceCode) {
    try {
        const memberData = await database.member.data.get(uuid, resourceCode);
        if (!memberData) {
            throw `member with uuid ${uuid} not found`;
        }
        await database.member.data.remove(uuid, resourceCode);
        await deleteForResource("member", uuid);
        for (const resource of ["file", "member", "resource"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
