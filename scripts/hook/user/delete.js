import { remove } from "../../database/user/data.js";
const database = {
    user: {
        data: {
            remove
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { initializeDatabaseFile, initializeDatabaseRole, initializeDatabaseUser } from "../../core/cache/core.js";
import deleteForResource from "../file/media/delete-for-resource.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (uuid) {
    try {
        await database.user.data.remove(uuid);
        await deleteForResource("user", uuid);
        await initializeDatabaseUser();
        await initializeDatabaseRole();
        await initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}