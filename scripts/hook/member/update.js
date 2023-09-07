import { update } from "../../database/member/data.js";
const database = {
    member: {
        data: {
            update
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseMember } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabaseMember
        },
        session: {
            rebuild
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
        await core.cache.session.rebuild();
        return getResourceByKey("member", "uuid", uuid)
    } catch(error) {
        throw error
    }
}