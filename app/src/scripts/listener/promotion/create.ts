import type { Context, ListenerTarget, PromotionInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const promotionData: PromotionInsert = {
            title: getValueFromTarget("title", target, "string"),
            created_by
        };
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
