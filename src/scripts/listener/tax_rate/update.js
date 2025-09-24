/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing tax_rate uuid";
        }
        const taxRateData = {
            uuid,
            name: undefined,
            rate: undefined,
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                default:
                    if (item.attributes.name in taxRateData) {
                        taxRateData[item.attributes.name] = item.value;
                    }
                    break;
            }
        }
        await hook["tax_rate/update"](taxRateData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Steuersatz ${taxRateData.name} erfolgreich aktualisiert.`
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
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
