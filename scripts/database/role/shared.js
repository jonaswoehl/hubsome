import { extend as sharedExtend } from "../shared/data.js";
import * as user from "../user/index.js";
import * as component from "../component/index.js";

const database = {
    component,
    user
}

const extendableResources = [
    {
        resource: "component",
        code: "component"
    }
]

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