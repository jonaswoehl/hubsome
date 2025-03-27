/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const taxRateData = {
            name: undefined,
            rate: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in taxRateData === false) {
                continue;
            }
            taxRateData[item.attributes.name] = item.value;
        }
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
