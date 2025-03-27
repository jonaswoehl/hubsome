/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing tag uuid";
        }
        const tagData = {
            uuid,
            name: undefined,
            slug: undefined,
            description: undefined,
            internal: undefined,
            active: undefined,
            field: [],
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                default:
                    if (item.attributes.name in tagData) {
                        tagData[item.attributes.name] = item.value;
                        continue;
                    }
                    tagData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        await hook["tag/update"](tagData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Tag ${tagData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren des Tags: ${error}`
        );
        throw error;
    }
}
