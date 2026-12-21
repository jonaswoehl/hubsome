import type { Context, ListenerTarget, ResourceUUID, Currency } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { completeDelete } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const nameValidation = getValueFromTarget("name", target, "string");
        const { name } = core.cache.core.getResourceByKey<Currency>("currency", "uuid", uuid);
        if (nameValidation !== name) {
            throw `name validation input ${nameValidation} not matching name ${name}`;
        }
        await hook["currency/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Currency {name} deleted successfully.", { name })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the currency: {error}", { error })
        );
        throw error;
    }
}
