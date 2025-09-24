/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const promotionData = {
            uuid,
            title: undefined,
            description: undefined,
            disclaimer: undefined,
            start_at: undefined,
            end_at: undefined,
            active: undefined,
            article: [],
            tag: [],
            updated_by,
            field: []
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "article":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            promotionData.article.push(uuid);
                        }
                    }
                    break;
                case "tag_external":
                case "tag_internal":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            promotionData.tag.push(uuid);
                        }
                    }
                    break;
                default:
                    if (item.attributes.name in promotionData) {
                        promotionData[item.attributes.name] = item.value;
                        continue;
                    }
                    promotionData.field.push({
                        code: item.attributes.name,
                        value: item.value
                    });
                    break;
            }
        }
        await hook["promotion/update"](promotionData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Verkaufsaktion ${promotionData.title} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der Verkaufsaktion: ${error}`
        );
        throw error;
    }
}
