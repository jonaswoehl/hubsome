import type { Context, Promotion, PromotionUpdate, ResourceUUID, Tag } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * duplicates a promotion, e.g. from the resource list: the copy gets the title with the addition "(Copy)" - along with
 * the description, the disclaimer, the period, the articles, the tags and the values of the fields (except unique
 * ones). the vouchers stay with the original, their codes are redeemable and belong to its campaign. the copy is
 * inactive and unpublished, so it does not go live unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const promotion = core.cache.core.getResourceByKey<Promotion & { tag?: Tag[] | null }>("promotion", "uuid", options.uuid);
        if (!promotion) {
            throw `promotion with uuid ${options.uuid} not found`;
        }
        const { uuid: issuer } = session.getIssuer();
        const title = locale.translate("{title} (Copy)", { title: promotion.title });
        const promotionCreated = await hook["promotion/create"]({ title, published: false, created_by: issuer });
        if (!promotionCreated) {
            throw "the copy was not created";
        }
        const promotionData: PromotionUpdate = {
            uuid: promotionCreated.uuid,
            title,
            description: promotion.description,
            disclaimer: promotion.disclaimer,
            start_at: promotion.start_at,
            end_at: promotion.end_at,
            published: false,
            updated_by: issuer,
            article: promotion.article?.map(({ uuid }) => uuid) ?? null,
            tag: promotion.tag?.map(({ uuid }) => uuid) ?? null,
            field: shared.field.getCopyValues(promotion)
        };
        await hook["promotion/update"](promotionData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Promotion {title} duplicated as {copy}.", { title: promotion.title, copy: title })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the promotion: {error}", { error })
        );
        throw error;
    }
}
