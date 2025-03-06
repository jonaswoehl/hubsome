import { extend as sharedExtend } from "../shared/data.js";
import * as user from "../user/index.js";
import * as component from "../component/index.js";

const database = {
    component,
    user
}

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "component",
        code: "component"
    }
]

/**
 * 
 * @param {import("@hubsome/types").Role} roleItem 
 * @returns {Promise<import("@hubsome/types").Role>}
 */
async function extend(roleItem) {
    try {
        roleItem.user = await database.user.all.getByRole(roleItem.uuid);
        await sharedExtend(roleItem, "role", extendableResources);
        roleItem._resource = "role";
        return roleItem
    } catch(error) {
        throw error
    }
}

export {
    extend,
    extendableResources
}