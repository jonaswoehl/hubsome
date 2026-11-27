import type { Context, ListenerTarget, ResourceUUID, Voucher } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { completeDelete } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

/** deletes a voucher - its code has to be typed to confirm, like the title of a promotion */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { code } = core.cache.core.getResourceByKey<Voucher>("voucher", "uuid", options.uuid);
        const codeValidation = getValueFromTarget<string>("title", target, "string");
        if (codeValidation?.trim().toLowerCase() !== code.toLowerCase()) {
            throw `code validation input ${codeValidation} not matching code ${code}`;
        }
        await hook["voucher/delete"](options.uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Voucher {code} deleted successfully.", { code })
        );
        await completeDelete(client);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while deleting the voucher: {error}", { error })
        );
        throw error;
    }
}
