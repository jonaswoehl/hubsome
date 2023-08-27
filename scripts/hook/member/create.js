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
import { getResourceByKey, initializeDatabaseMember } from "../../core/cache/core.js";
import { clear } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            clear
        }
    }
}


export default async function (memberData) {
    try {
        const uuid = createUuid();
        memberData.uuid = uuid;
        await database.member.data.create(memberData);
        await database.event.data.create("member", uuid, "create");
        await initializeDatabaseMember();
        core.cache.session.clear();
        return getResourceByKey("member", "uuid", uuid)
    } catch(error) {
        throw error
    }
}