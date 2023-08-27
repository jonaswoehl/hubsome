import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    const { client, session } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const vacancyData = {
            created_by
        }
        for (const item of target) {
            switch (item.attributes.name) {
                case "division":
                    vacancyData.division_uuid = item.value;
                    break;
                case "business":
                    vacancyData.business_uuid = item.value;
                    break;
                default:
                    vacancyData[item.attributes.name] = item.value;
                    break;
            }
        }
        console.log(vacancyData)
        await hook["vacancy/create"](vacancyData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Stellenausschreibung ${vacancyData.title} erfolgreich erstellt.`);
        client.execute("toggleOverlay", "#overlay-vacancy-create", false);
    } catch(error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", `Fehler beim Erstellen der Stellenausschreibung: ${error}`);
        throw error
    }
}