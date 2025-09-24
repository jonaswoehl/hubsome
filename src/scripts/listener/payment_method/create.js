/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const paymentMethodData = {
            code: undefined,
            name: undefined,
            type: undefined,
            created_by
        };
        for (const item of target) {
            paymentMethodData[item.attributes.name] = item.value;
        }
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
