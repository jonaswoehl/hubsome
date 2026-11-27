import type { Context, ListenerTarget, ResourceUUID, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { completeDelete } from "@src/scripts/listener/shared.js";
import { assertUserManageable } from "@src/scripts/session/backend-access.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, session, getValueFromTarget, locale } = utility;
    try {
        const { uuid } = options;
        const fullNameValidation = getValueFromTarget<string>("full_name", target, "string");
        const { first_name, last_name } = core.cache.core.getResourceByKey<User>(
            "user",
            "uuid",
            uuid
        );
        if (fullNameValidation !== `${first_name} ${last_name}`) {
            throw `full name validation input ${fullNameValidation} not matching full name ${first_name} ${last_name}}`;
        }
        assertUserManageable(session.getIssuer().uuid, uuid, null);
        await hook["user/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("User {first_name} {last_name} deleted successfully.", { first_name, last_name })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the user: {error}", { error })
        );
        throw error;
    }
}
