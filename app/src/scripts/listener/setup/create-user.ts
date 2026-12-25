import type { Context, ListenerTarget, Role, UserInsert } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

import { readTargetText } from "../shared.js";
import { runSetupStep } from "./shared.js";

/**
 * the first user, the administrator - created once: the view shows the step as done afterwards, without the form
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { hook, getValueFromTarget, locale } = utility;
    await runSetupStep("user", utility, async () => {
        if (await database.user.all.get()) {
            throw locale.translate("The administrator has already been created.");
        }
        const firstName = readTargetText(target, "first_name");
        const lastName = readTargetText(target, "last_name");
        const email = readTargetText(target, "email");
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
