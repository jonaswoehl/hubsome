import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    const { client } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        await hook["shared/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Element erfolgreich gelöscht.`);
    } catch(error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", `Fehler beim Löschen des Elements: ${error}`);
        throw error
    }
}