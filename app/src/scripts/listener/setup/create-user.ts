import type { Context, ListenerTarget, Role, UserInsert } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

import { readText, runSetupStep } from "./shared.js";

/**
 * the first user, the administrator - created once: the view shows the step as done afterwards, without the form
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { hook, getValueFromTarget, locale } = utility;
    await runSetupStep("user", utility, async () => {
        if (await database.user.all.get()) {
            throw locale.translate("The administrator has already been created.");
        }
        const firstName = readText(getValueFromTarget("first_name", target, "string"));
        const lastName = readText(getValueFromTarget("last_name", target, "string"));
        const email = readText(getValueFromTarget("email", target, "string"));
        if (!firstName || !lastName || !email) {
            throw locale.translate("Fill in every field.");
        }
        const { uuid: roleDefaultUuid } = core.cache.core.getResourceByKey<Role>("role", "default", true);
        const userData: UserInsert = {
            first_name: firstName,
            last_name: lastName,
            email,
            gender_uuid: getValueFromTarget("gender", target, "string"),
            role_uuid: roleDefaultUuid,
            active: true,
            created_by: "setup"
        };
        await hook["user/create"](userData);
    });
}
