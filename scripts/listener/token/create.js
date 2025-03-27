/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        const { resource, resource_uuid, type } = options;
        console.log(options);
        const tokenCreated = await hook["token/create"]({
            resource,
            resource_uuid,
            type
        });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Token ${tokenCreated.token} erfolgreich erstellt.`
        );
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Tokens: ${error}`
        );
    }
}
