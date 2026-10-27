import type { Context, ListenerTarget, ResourceUUID, TaxRateUpdate } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing tax_rate uuid";
        }
        const taxRateData: TaxRateUpdate = {
            uuid,
            name: getValueFromTarget("name", target, "string"),
            rate: getValueFromTarget("rate", target, "number"),
            updated_by
        };
        await hook["tax_rate/update"](taxRateData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Tax rate {name} updated successfully.", { name: taxRateData.name })
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the tax rate: {error}", { error })
        );
        throw error;
    }
}
