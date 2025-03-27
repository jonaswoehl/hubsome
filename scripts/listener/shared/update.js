/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid, resource_alias } = options;
        const sharedData = {
            uuid,
            slug: undefined,
            page_uuid: undefined,
            sitemap_exclude: undefined,
            active: undefined,
            updated_by
        };
        for (const item of target) {
            sharedData[item.attributes.name] = item.value;
        }
        await hook["shared/update"](sharedData, resource_alias);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Element erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Fehler bei der Aktualisierung des Elements: ${error}`
        );
        throw error;
    }
}
