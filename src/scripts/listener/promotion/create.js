/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const promotionData = {
            title: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in promotionData === false) {
                continue;
            }
            promotionData[item.attributes.name] = item.value;
        }
        await hook["promotion/create"](promotionData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Verkaufsaktion ${promotionData.title} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-promotion-create", false);
    } catch (error) {
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen von Verkaufsaktion: ${error}.`
        );
        throw error;
    }
}
