import * as component from "../component/index.js";
import * as event from "../event/index.js";
import { extendFieldData, markField } from "../field/shared.js";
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
};
import { resetIfInvalid } from "./config.js";

/**
 *
 * @param {import("@hubsome/types").User} userItem
 * @returns {Promise<import("@hubsome/types").User>}
 */
async function extend(userItem) {
    try {
        userItem.gender =
            userItem.gender_uuid !== null
                ? await database.gender.data.get(userItem.gender_uuid)
                : null;
        userItem.config = await database.user.config.get(userItem.uuid);
        userItem.role = await database.role.data.get(userItem.role_uuid);
        if (userItem.role) {
            await database.role.shared.extend(userItem.role);
        }
        const configReset = await resetIfInvalid(
            userItem.uuid,
            userItem.config
        );
        if (configReset) {
            userItem.config = configReset;
        }
        markField("user", userItem);
        await extendFieldData(userItem);
        userItem._resource = "user";
        return userItem;
    } catch (error) {
        throw error;
    }
}

export { extend };
