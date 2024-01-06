import * as role_has_resource from "../role_has_resource/index.js";
import * as user from "../user/index.js";
import * as component from "../component/index.js";

const database = {
    component,
    role_has_resource,
    user
}

async function extendWithResource(roleItem) {
    try {
        roleItem.user = await database.user.all.getByRole(roleItem.uuid);
        roleItem.component = await database.role_has_resource.component.getComponent(roleItem.uuid);
        if (roleItem.component) {
            for (const item of roleItem.component) {
                await database.component.shared.extend(item)
            }
        }
        roleItem._resource = "role";
        return roleItem
    } catch(error) {
        throw error
    }
}

export {extendWithResource}