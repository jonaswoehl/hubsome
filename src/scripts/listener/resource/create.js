/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook, session } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const resourceData = {
            code: undefined,
            name: undefined,
            template: undefined
        };
        for (const item of target) {
            if (item.attributes.name in resourceData === false) {
                continue;
            }
            resourceData[item.attributes.name] = item.value;
        }
        await hook["resource/create"](resourceData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Resource ${resourceData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Ressource: ${error}`
        );
    }
}
