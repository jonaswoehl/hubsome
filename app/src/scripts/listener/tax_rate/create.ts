import type { Context, ListenerTarget, TaxRateInsert } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const taxRateData: TaxRateInsert = {
            name: getValueFromTarget("name", target, "string"),
            rate: getValueFromTarget("rate", target, "number"),
            created_by
        };
        await hook["tax_rate/create"](taxRateData);
        await completeCreate(client, "tax_rate");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Tax rate {name} created successfully.", { name: taxRateData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the tax rate: {error}", { error })
        );
        throw error;
    }
}
