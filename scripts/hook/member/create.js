import { create as createUuid } from "../../shared/uuid.js";
import { create as createMember } from "../../database/member/data.js";
import { create as createEvent } from "../../database/event/data.js";
const database = {
    event: {
        data: {
            create: createEvent
        }
    },
    member: {
        data: {
            create: createMember
        }
    }
}
import { getResourceByKey, addResource, initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

/**
 * 
 * @param {import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate} memberData 
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode] in case a custom resource based on the member template should be created
 * @returns {Promise<import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate>}
 */
export default async function (memberData, resourceCode) {
    try {
        const uuid = createUuid();
        memberData.uuid = uuid;
        await database.member.data.create(memberData, resourceCode);
        await addResource("member", uuid);
        if (resourceCode) {
            await initializeResource("resource");
        }
        await core.cache.session.rebuild();
        return getResourceByKey(resourceCode ?? "member", "uuid", uuid)
    } catch(error) {
        throw error
    }
}