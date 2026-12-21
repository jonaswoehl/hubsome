import type { Context, CurrencyUpdate, ListenerTarget, ResourceUUID } from "@src/types/index.js";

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
            throw "missing currency uuid";
        }
        const currencyData: CurrencyUpdate = {
            uuid,
            name: getValueFromTarget("name", target, "string"),
            iso_code: getValueFromTarget("iso_code", target, "string"),
            symbol: getValueFromTarget("symbol", target, "string"),
            updated_by
        };
        await hook["currency/update"](currencyData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Currency {name} updated successfully.", { name: currencyData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the currency: {error}", { error })
        );
        throw error;
    }
}
