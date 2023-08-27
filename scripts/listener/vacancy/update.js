import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    const { client, session } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const vacancyData = {
            uuid,
            title: undefined,
            description: undefined,
            assignment: undefined,
            qualification: undefined,
            benefit: undefined,
            start_at: undefined,
            end_at: undefined,
            active: undefined,
            division_uuid: undefined,
            business_uuid: undefined,
            field: [],
            updated_by
        }
        for (const item of target) {
            switch (item.attributes.name) {
                case "business":
                    vacancyData.business_uuid = item.value;
                    break;
                case "division":
                    vacancyData.division_uuid = item.value;
                    break;
                default:
                    if (item.attributes.name in vacancyData) {
                        vacancyData[item.attributes.name] = item.value;
                        continue
                    }
                    vacancyData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    })
                    break;
            }
        }
        await hook["vacancy/update"](vacancyData);
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Stellenausschreibung ${vacancyData.title} erfolgreich gelöscht.`);
    } catch(error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", `Fehler beim Löschen der Stellenausschreibung: ${error}`);
        throw error
    }
}