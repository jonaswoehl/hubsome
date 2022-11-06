import * as roleHasResource from "../role_has_resource/index.js";
import * as user from "../user/index.js";

const database = {
    roleHasResource: roleHasResource,
    user: user
}

function extendWithResource(roleItem) {
    return new Promise(async function(resolve, reject) {
        try {
            roleItem.user = await database.user.all.getByRole(roleItem.uuid);
            roleItem.component = await database.roleHasResource.component.getComponent(roleItem.uuid);
            resolve(roleItem)
        } catch(error) {
            reject(error)
        }
    })
}

export {extendWithResource}