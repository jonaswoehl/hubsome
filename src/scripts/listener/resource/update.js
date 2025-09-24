/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const resourceData = {
            uuid,
            code: undefined,
            name: undefined,
            description: undefined,
            template: undefined,
            identifier: undefined,
            updated_by
        };
        for (const item of target) {
            if (item.attributes.name in resourceData === false) {
                continue;
            }
            resourceData[item.attributes.name] = item.value;
        }
        await hook["resource/update"](resourceData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Resource ${resourceData.name} erfolgreich aktualisiert.`
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der Ressource: ${error}`
        );
    }
}
