import { update } from "../../database/member/data.js";
const database = {
    member: {
        data: {
            update
        }
    }
}
import { clear } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseMember } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabaseMember
        },
        session: {
            clear
        }
    }
}

export default async function (memberData) {
    try {
        const {
            uuid
        } = memberData;
        await database.member.data.update(memberData);
        await initializeDatabaseMember();
        core.cache.session.clear();
        return getResourceByKey("member", "uuid", uuid)
    } catch(error) {
        throw error
    }
}