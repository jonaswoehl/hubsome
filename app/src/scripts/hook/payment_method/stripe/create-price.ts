import type { Article, ResourceUUID, SubscriptionInterval } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getArticleGross } from "@src/scripts/hook/payment_method/paypal/create-plan.js";

import { getStripeMethod, stripeRequest, toMinorUnit } from "./shared.js";

export interface StripePrice {
    product_id: string;
    price_id: string;
    /** the gross price per period it was created with */
    price: number;
    currency: string;
    interval_unit: SubscriptionInterval;
    interval_count: number;
}

/**
 * creates a product and a recurring price at stripe for an article, which is then paid as a subscription:
 * the gross price of the article every period, tax included. a price can not change afterwards - a new
 * price of the article means a new one, see `subscription/ensure-plan`
 */
export default async function (
    articleUuid: ResourceUUID,
    options: { payment_method_uuid?: ResourceUUID | null; interval_unit?: SubscriptionInterval; interval_count?: number; name?: string } = {}
): Promise<StripePrice> {
    const paymentMethod = getStripeMethod(options.payment_method_uuid);
    const article = core.cache.core.getResourceByKey<Article>("article", "uuid", articleUuid);
    if (!article) {
        throw `article ${articleUuid} not found`;
    }
    const { gross } = getArticleGross(article);
    if (gross <= 0) {
        throw `article ${article.name} has no price`;
    }
    const currency = paymentMethod.config.currency || "eur";
    const intervalUnit = options.interval_unit ?? "month";
    const intervalCount = options.interval_count ?? 1;
    const product = await stripeRequest<{ id: string }>("/v1/products", {
        method: "POST",
        payment_method_uuid: paymentMethod.uuid,
        param: {
            name: (options.name ?? article.name).slice(0, 250),
            metadata: { hubsome_article: article.uuid }
        }
    });
    const price = await stripeRequest<{ id: string }>("/v1/prices", {
        method: "POST",
        payment_method_uuid: paymentMethod.uuid,
        param: {
            product: product.id,
            currency,
            unit_amount: toMinorUnit(gross),
            // the price is what the subscriber pays - tax included, as with paypal
            tax_behavior: "inclusive",
            recurring: { interval: intervalUnit, interval_count: intervalCount },
            metadata: { hubsome_article: article.uuid }
        }
    });
    return {
        product_id: product.id,
        price_id: price.id,
        price: gross,
        currency,
        interval_unit: intervalUnit,
        interval_count: intervalCount
    };
}
