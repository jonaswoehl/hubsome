/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const fieldData = {
            uuid,
            resource: undefined,
            code: undefined,
            name: undefined,
            prefix: undefined,
            suffix: undefined,
            type: undefined,
            source_resource: undefined,
            source_option: undefined,
            localize: undefined,
            description: undefined,
            updated_by
        };

        for (const item of target) {
            if (item.attributes.name in fieldData === false) {
                continue;
            }
            switch (item.attributes.name) {
                case "source_option":
                    fieldData[item.attributes.name] =
                        item.value?.split(",") ?? null;
                    break;
                default:
                    fieldData[item.attributes.name] = item.value;
                    break;
            }
        }
        await hook["field/update"](fieldData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Feld ${fieldData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler bei der Aktualisierung des Felds: ${error}`
        );
        throw error;
    }
}
