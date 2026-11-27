import type { Context, Global, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { completeDelete } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { uuid } = options;
        const { code, name } = core.cache.core.getResourceByKey<Global>("global", "uuid", uuid);
        const nameValidation = getValueFromTarget("name", target, "string");
        if (nameValidation !== name) {
            throw `name validation input ${nameValidation} not matching code ${code}`;
        }
        await hook["global/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Variable {name} deleted successfully.", { name })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the variable: {error}.", { error })
        );
    }
}
