/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const countryData = {
            created_by
        };
        for (const item of target) {
            countryData[item.attributes.name] = item.value;
        }
        await hook["country/create"](countryData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Land ${countryData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-country-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Landes: ${error}`
        );
    }
}
