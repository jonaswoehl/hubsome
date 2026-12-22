import type { Context, ListenerTarget, PromotionUpdate, ResourceUUID } from "@src/types/index.js";

import { toSessionDate } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const promotionData: PromotionUpdate = {
            uuid,
            title: getValueFromTarget("title", target, "string"),
            description: JSON.parse(getValueFromTarget("description", target, "string") || "null"),
            disclaimer: JSON.parse(getValueFromTarget("disclaimer", target, "string") || "null"),
            start_at: toSessionDate(getValueFromTarget<string>("start_at", target, "string"), session.id)!,
            end_at: toSessionDate(getValueFromTarget<string>("end_at", target, "string"), session.id)!,
            published: getValueFromTarget("published", target, "boolean"),
            article: getValueFromTarget<string | null>("article", target, "string")?.split(",") ?? null,
            tag: (() => {
                let internal: string[] | null = null;
                let external: string[] | null = null;
                try {
                    internal = getValueFromTarget<string | null>("tag_internal", target, "string")?.split(",") ?? null
                } catch(error) {}
                try {
                    external = getValueFromTarget<string | null>("tag_external", target, "string")?.split(",") ?? null
                } catch(error) {}
                if (!internal && !external) {
                    return null
                }
                return [...(internal ?? []), ...(external ?? [])]
            })(),
            updated_by
        };
        for (const item of target) {
            if (!item.attributes.name) {
                continue
            }
            if (item.attributes.name in promotionData) {
                continue
            }
            if (!promotionData.field) {
                promotionData.field = []
            }
            promotionData.field.push({
                code: item.attributes.name,
                value: item.value
            })
        }
        await hook["promotion/update"](promotionData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Promotion {title} updated successfully.", { title: promotionData.title })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the promotion: {error}", { error })
        );
        throw error;
    }
}
