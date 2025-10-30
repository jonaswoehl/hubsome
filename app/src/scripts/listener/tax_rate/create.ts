import type { Context, ListenerTarget, TaxRateInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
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
            `Steuersatz ${taxRateData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-tax_rate-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Steuersatzes: ${error}`
        );
        throw error;
    }
}
