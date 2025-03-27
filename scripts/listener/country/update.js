/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const countryData = {
            uuid,
            name: undefined,
            continent: undefined,
            language: undefined,
            locale: undefined,
            iso_code_a2: undefined,
            iso_code_a3: undefined,
            currency_uuid: undefined,
            updated_by
        };
        for (const item of target) {
            if (item.attributes.name in countryData) {
                countryData[item.attributes.name] = item.value;
                continue;
            }
        }
        await hook["country/update"](countryData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Land ${countryData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren des Landes: ${error}`
        );
        client.execute("toggleLoadingOverlay", false);
    }
}
