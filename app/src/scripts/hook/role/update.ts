import type { Role, RoleUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (roleData: RoleUpdate): Promise<Role> {
    const { uuid } = roleData;
    await database.role.data.update(roleData);
    await database.resource_has_resource.all.updateExtendableResources(
        "role",
        roleData,
        database.role.shared.extendableResources
    );
    await core.cache.core.updateResource("role", uuid);
    for (const resource of ["component", "user"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("role", "uuid", uuid);
}
