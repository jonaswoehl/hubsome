import type { Context, ListenerTarget, UserInsert } from "@src/types/index.js";

import { assertUserManageable } from "@src/scripts/session/backend-access.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const userData: UserInsert = {
            first_name: getValueFromTarget("first_name", target, "string"),
            last_name: getValueFromTarget("last_name", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            gender_uuid: getValueFromTarget("gender", target, "string"),
            role_uuid: getValueFromTarget("role", target, "string"),
            created_by
        };
        assertUserManageable(created_by, null, userData.role_uuid);
        await hook["user/create"](userData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("User {first_name} {last_name} created successfully.", { first_name: userData.first_name, last_name: userData.last_name })
        );
        client.execute("toggleOverlay", "#overlay-user-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the user: {error}.", { error })
        );
        client.execute("toggleOverlay", "#overlay-user-create", false);
        throw error;
    }
}
