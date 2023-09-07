import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    const { client, session } = utility;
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
            localize: undefined,
            description: undefined,
            updated_by
        }

        for (const item of target) {
            if (item.attributes.name in fieldData === false) {
                continue
            }
            fieldData[item.attributes.name] = item.value
        }
        console.log(fieldData)
        const fieldDataUpdated = await hook["field/update"](fieldData);
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Feld ${fieldData.name} erfolgreich aktualisiert.`);
        console.log(fieldDataUpdated)
    } catch(error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", `Fehler bei der Aktualisierung des Felds: ${error}`);
        throw error
    }
}