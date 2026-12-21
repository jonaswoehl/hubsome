import type { Context, CurrencyInsert, ListenerTarget } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const currencyData: CurrencyInsert = {
            name: getValueFromTarget("name", target, "string"),
            iso_code: getValueFromTarget("iso_code", target, "string"),
            symbol: getValueFromTarget("symbol", target, "string"),
            created_by
        };
        await hook["currency/create"](currencyData);
        await completeCreate(client, "currency");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Currency {name} created successfully.", { name: currencyData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the currency: {error}", { error })
        );
        throw error;
    }
}
