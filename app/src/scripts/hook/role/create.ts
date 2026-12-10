import type { Role, RoleInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (roleData: RoleInsert): Promise<Role> {
    shared.identifier.assert("role", roleData.code);
    const uuid = await database.role.data.create(roleData);
    await core.cache.core.addResource("role", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("role", "uuid", uuid);
}
