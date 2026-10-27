import type { Context, ListenerTarget, TaxRateInsert } from "@src/types/index.js";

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
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Tax rate {name} created successfully.", { name: taxRateData.name })
        );
        client.execute("toggleOverlay", "#overlay-tax_rate-create", false);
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
