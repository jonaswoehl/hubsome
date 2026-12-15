import type { Article, ResourceUUID, TaxRate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { roundToCent } from "@src/scripts/shared/price.js";
import { paypalRequest } from "./request.js";

export interface PaypalPlanOptions {
    payment_method_uuid?: ResourceUUID;
    /** the billing period, one month by default */
    interval_unit?: "DAY" | "WEEK" | "MONTH" | "YEAR";
    interval_count?: number;
    /** the name of the plan at paypal, the name of the article by default */
    name?: string;
}

export interface PaypalPlan {
    product_id: string;
    plan_id: string;
    /** the price per period the plan was created with, gross */
    price: number;
    currency: string;
    interval_unit: string;
    interval_count: number;
}

/** the gross price of an article - `price_sales` is net, the tax rate of the article is added */
export function getArticleGross(article: Article): { gross: number; rate: number } {
    const taxRate = article.tax_rate as TaxRate | null | undefined;
    const rate = Number(taxRate?.rate ?? 0);
    return { gross: roundToCent(Number(article.price_sales ?? 0) * (1 + rate / 100)), rate };
}

/**
 * creates a product and a billing plan at paypal for an article, which is then paid as a subscription:
 * the gross price of the article every period, tax included. paypal plans can not change their price
 * afterwards - a new price means a new plan, so the caller keeps the ids and creates one when the price
 * of the article differs from `price`
 */
export default async function (articleUuid: ResourceUUID, options: PaypalPlanOptions = {}): Promise<PaypalPlan> {
    const article = core.cache.core.getResourceByKey<Article>("article", "uuid", articleUuid);
    if (!article) {
        throw `article ${articleUuid} not found`;
    }
    const { gross, rate } = getArticleGross(article);
    if (gross <= 0) {
        throw `article ${article.name} has no price`;
    }
    // the orders of the paypal payment method are in euro as well
    const currency = "EUR";
    const intervalUnit = options.interval_unit ?? "MONTH";
    const intervalCount = options.interval_count ?? 1;
    const product = await paypalRequest<{ id: string }>("/v1/catalogs/products", {
        method: "POST",
        payment_method_uuid: options.payment_method_uuid,
        body: {
            name: (options.name ?? article.name).slice(0, 127),
            description: (article.description ?? article.name).toString().slice(0, 256),
            type: "SERVICE",
            category: "SOFTWARE"
        }
    });
    const plan = await paypalRequest<{ id: string }>("/v1/billing/plans", {
        method: "POST",
        payment_method_uuid: options.payment_method_uuid,
        body: {
            product_id: product.id,
            name: (options.name ?? article.name).slice(0, 127),
            status: "ACTIVE",
            billing_cycles: [{
                frequency: { interval_unit: intervalUnit, interval_count: intervalCount },
                tenure_type: "REGULAR",
                sequence: 1,
                // 0 renews until the subscription is cancelled
                total_cycles: 0,
                pricing_scheme: { fixed_price: { value: gross.toFixed(2), currency_code: currency } }
            }],
            payment_preferences: {
                auto_bill_outstanding: true,
                payment_failure_threshold: 3
            },
            ...(rate > 0 ? { taxes: { percentage: rate.toFixed(2), inclusive: true } } : {})
        }
    });
    return {
        product_id: product.id,
        plan_id: plan.id,
        price: gross,
        currency,
        interval_unit: intervalUnit,
        interval_count: intervalCount
    };
}
