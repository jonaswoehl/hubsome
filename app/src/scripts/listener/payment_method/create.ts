import type { Context, ListenerTarget, PaymentMethodInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const paymentMethodData: PaymentMethodInsert = {
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            created_by
        };
        await hook["payment_method/create"](paymentMethodData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Zahlungsmethode ${paymentMethodData.name} erfolgreich erstellt.`
        );
        client.execute(
            "toggleOverlay",
            "#overlay-payment_method-create",
            false
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Beitrags: ${error}`
        );
        throw error;
    }
}
