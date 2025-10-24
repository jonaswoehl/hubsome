import type { ExtendableResource, Role, RoleRaw } from "@types";

import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";
import database from "@src/scripts/database/index.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "component",
        code: "component"
    }
];

export async function extend(roleItem: RoleRaw): Promise<Role> {
    roleItem.user = await database.user.all.getByRole(roleItem.uuid);
    await sharedExtend(roleItem, "role", extendableResources);
    roleItem._resource = "role";
    return roleItem as Role;
}
