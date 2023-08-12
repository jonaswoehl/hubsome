import * as component from "../component/index.js";
import * as event from "../event/index.js";
import * as gender from "../gender/index.js";
import * as role from "../role/index.js";
import * as userConfig from "./config.js";
const database = {
    component,
    gender,
    event,
    role,
    user: {
        config: userConfig
    }
}

async function extend(userItem) {
    try {
        userItem.gender = userItem.gender_uuid !== null ? await database.gender.data.get(userItem.gender_uuid) : null;
        userItem.config = await database.user.config.get(userItem.uuid);
        userItem._resource = "user";
        userItem.role = await database.role.data.get(userItem.role_uuid);
        if (userItem.role) {
            await database.role.shared.extendWithResource(userItem.role)
        }
        return userItem
    } catch(error) {
        throw error
    }
}

export {extend}