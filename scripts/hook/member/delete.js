import { get, remove } from "../../database/member/data.js";
const database = {
    member: {
        data: {
            get,
            remove
        }
    }
}

import { initializeDatabaseFile, initializeDatabaseMember } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import deleteForResource from "../file/media/delete-for-resource.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}


export default async function (uuid, resourceAlias) {
    try {
        const memberData = await database.member.data.get(uuid);
        if (!memberData) {
            throw `member with uuid ${uuid} not found`
        }
        await database.member.data.remove(uuid);
        await deleteForResource("member", uuid);
        await initializeDatabaseMember();
        await initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}
