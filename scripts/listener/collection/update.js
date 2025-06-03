/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const collectionData = {
            uuid,
            slug: undefined,
            type: undefined,
            active: undefined,
            updated_by,
            policy: []
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "policy":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            collectionData[item.attributes.name].push(uuid);
                        }
                    }
                    break;
                default:
                    if (item.attributes.name in collectionData === false) {
                        continue
                    }
                    collectionData[item.attributes.name] = item.value;
                    break;
            }
        }
        await hook["collection/update"](collectionData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Collection ${collectionData.slug} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der Collection: ${error}`
        );
    }
}
