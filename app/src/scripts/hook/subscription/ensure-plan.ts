import type { Article, ResourceUUID, SubscriptionInterval, SubscriptionPlan } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { getArticleGross } from "@src/scripts/hook/payment_method/paypal/create-plan.js";
import { getProvider } from "./provider.js";

export interface EnsurePlanOption {
    interval_unit?: SubscriptionInterval;
    interval_count?: number;
    /** the name at the provider, the name of the article by default */
    name?: string;
    created_by?: string | null;
}

/**
 * the plan (paypal) or price (stripe) a subscription of an article is created with at a payment method -
 * created at the provider on first use, and again when the gross price of the article, the interval or the
 * account of the payment method (e.g. sandbox to live) changed, since a provider keeps a price for good
 */
export default async function (articleUuid: ResourceUUID, paymentMethodUuid: ResourceUUID, option: EnsurePlanOption = {}): Promise<SubscriptionPlan> {
    const { paymentMethod, provider } = getProvider(paymentMethodUuid);
    const article = core.cache.core.getResourceByKey<Article>("article", "uuid", articleUuid);
    if (!article) {
        throw `article ${articleUuid} not found`;
    }
    const intervalUnit = option.interval_unit ?? "month";
    const intervalCount = option.interval_count ?? 1;
    const { gross } = getArticleGross(article);
    const account = provider.getAccount(paymentMethod);
    const existing = (await database.subscription_plan.data.getByArticle(paymentMethod.uuid, article.uuid))
        .find(item => Number(item.price) === gross && item.interval_unit === intervalUnit && Number(item.interval_count) === intervalCount && item.account === account);
    if (existing) {
        return database.subscription_plan.shared.extend(existing);
    }
    const plan = await provider.createPlan(paymentMethod, article.uuid, {
        interval_unit: intervalUnit,
        interval_count: intervalCount,
        ...(option.name ? { name: option.name } : {})
    });
    const uuid = await database.subscription_plan.data.create({
        payment_method_uuid: paymentMethod.uuid,
        article_uuid: article.uuid,
        external_id: plan.external_id,
        product_id: plan.product_id,
        price: plan.price,
        currency: plan.currency,
        interval_unit: plan.interval_unit,
        interval_count: plan.interval_count,
        account,
        created_by: option.created_by ?? "core"
    });
    return database.subscription_plan.shared.extend((await database.subscription_plan.data.get(uuid))!);
}
