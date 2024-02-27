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
import { getResourceByKey, initializeDatabaseMember, initializeDatabaseResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}


export default async function (memberData, resourceCode) {
    try {
        const uuid = createUuid();
        memberData.uuid = uuid;
        await database.member.data.create(memberData, resourceCode);
        await initializeDatabaseMember();
        if (resourceCode) {
            await initializeDatabaseResource()
        }
        await core.cache.session.rebuild();
        return getResourceByKey(resourceCode ?? "member", "uuid", uuid)
    } catch(error) {
        throw error
    }
}