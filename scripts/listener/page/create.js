import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    const { client } = utility;
    try {
        const pageData = {};
        for (const item of target) {
            pageData[item.attributes.name] = item.value
        }
        console.log(pageData)
        await hook["page/create"](pageData);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Seite ${pageData.slug} erfolgreich erstellt.`);
    } catch(error) {
        client.execute("displayStatusOverlay", "#overlay-status-error", `Fehler beim Erstellen der Seite: ${error}.`);
        throw error
    }
}