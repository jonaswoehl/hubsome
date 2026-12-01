import type { Context, ListenerTarget, ResourceUUID, UserUpdate } from "@src/types/index.js";

import { assertUserManageable } from "@src/scripts/session/backend-access.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const userData: UserUpdate = {
            uuid,
            gender_uuid: getValueFromTarget("gender", target, "string"),
            first_name: getValueFromTarget("first_name", target, "string"),
            last_name: getValueFromTarget("last_name", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            business_uuid: getValueFromTarget<string | null>("business", target, "string") || null,
            role_uuid: getValueFromTarget("role", target, "string"),
            active: getValueFromTarget("active", target, "boolean"),
            updated_by
        };
        assertUserManageable(updated_by, uuid, userData.role_uuid);
        await hook["user/update"](userData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("User {first_name} {last_name} updated successfully.", { first_name: userData.first_name, last_name: userData.last_name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the user: {error}", { error })
        );
        throw error;
    }
}
