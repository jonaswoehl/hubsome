import type { Context, ListenerTarget, Role, UserInsert } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    try {
        const { uuid: roleDefaultUuid } = core.cache.core.getResourceByKey<Role>("role", "default", true);
        const userData: UserInsert = {
            first_name: getValueFromTarget("first_name", target, "string"),
            last_name: getValueFromTarget("last_name", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            gender_uuid: getValueFromTarget("gender", target, "string"),
            role_uuid: roleDefaultUuid,
            active: true,
            created_by: "setup"
        };
        console.log(userData)
        await hook["user/create"](userData);
        try {
            await hook["setup/complete"]();
        } catch (error) {}
        await client.refresh();
    } catch (error) {
        console.log(error)
    }
}
