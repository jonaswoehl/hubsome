import type { Context, ListenerTarget, ResourceUUID, Role } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { assertRoleManageable } from "@src/scripts/session/backend-access.js";
import { completeDelete } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget, locale, session } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const nameValidation = getValueFromTarget("name", target, "string");
        const { uuid } = options;
        assertRoleManageable(session.getIssuer().uuid, uuid, { remove: true });
        const { name } = core.cache.core.getResourceByKey<Role>("role", "uuid", uuid);
        if (nameValidation !== name) {
            throw `slug validation input ${nameValidation} not matching name ${name}`;
        }
        await hook["role/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Role {name} deleted successfully.", { name })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the role: {error}", { error })
        );
        throw error;
    }
}
