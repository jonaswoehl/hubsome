import type { Role, RoleUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import { toComponentPermission } from "@src/scripts/shared/permission.js";

export default async function (roleData: RoleUpdate): Promise<Role> {
    const { uuid } = roleData;
    shared.identifier.assert("role", roleData.code, { uuid: roleData.uuid });
    // the permissions as they are, for the components the update names none of (e.g. one of the api)
    const permissionCurrent = new Map(
        core.cache.core.findResourceByKey<Role>("role", "uuid", uuid)?.component?.map(item => [item.uuid, item.permission ?? null])
    );
    await database.role.data.update(roleData);
    await database.resource_has_resource.all.updateExtendableResources(
        "role",
        roleData,
        database.role.shared.extendableResources,
        {
            getConfig: function (componentUuid) {
                const given = roleData.permission?.[componentUuid];
                const permission = toComponentPermission(given === undefined ? permissionCurrent.get(componentUuid) : given);
                return permission ? { permission } : null;
            }
        }
    );
    await core.cache.core.updateResource("role", uuid);
    for (const resource of ["component", "user"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("role", "uuid", uuid);
}
