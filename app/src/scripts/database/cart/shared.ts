import type {
    ExtendableResource,
    Cart,
    Article,
    CartArticle,
    CartTotal,
    CartVoucher,
    Setting,
    CartRaw,
    Voucher
} from "@types";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { roundToCent } from "@src/scripts/shared/price.js";
import { allocateDiscount, getDiscountedTotal } from "@src/scripts/shared/discount.js";
import calculate from "@src/scripts/hook/voucher/calculate.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "article",
        code: "article"
    }
];

export async function extend(cartItem: CartRaw): Promise<Cart> {
    await database.shared.data.extend(cartItem, "cart", extendableResources);
    cartItem.article = sortByAmount(cartItem.article);
    const { voucher, error } = await getVoucher(cartItem as CartRaw & Cart);
    applyVoucher(cartItem.article, voucher);
    cartItem.voucher = voucher ? toCartVoucher(voucher) : null;
    cartItem.voucher_error = error;
    cartItem.total = calculateTotal(cartItem.article);
    const issuer = await database[
        cartItem.resource as "guest" | "member"
    ].data.get(cartItem.resource_uuid);
    if (!issuer) {
        throw "can not identify cart issuer";
    }
    cartItem.issuer = issuer;
    const setting = core.cache.core.get<Setting>("setting");
    const coreBusinessUuid = setting.core.brand.business.uuid;
    if (coreBusinessUuid) {
        const businessData = await database.business.data.get(coreBusinessUuid);
        if (!businessData) {
            throw `can not find business with uuid ${coreBusinessUuid}`;
        }
        if (businessData.country_uuid) {
            const countryData = await database.country.data.get(
                businessData.country_uuid
            );
            if (!countryData) {
                throw `can not find country with uuid ${businessData.country_uuid}`;
            }
            const currencyData = await database.currency.data.get(
                countryData.currency_uuid
            );
            if (!currencyData) {
                throw `can not find currency with uuid ${countryData.currency_uuid}`;
            }
            cartItem.currency = currencyData;
        }
    }
    cartItem._resource = "cart";
    return cartItem as Cart;
}

/**
 * the totals of the lines: what is paid (after the discount of the lines, if a voucher gave them one), and before
 * the discount as `subtotal`. the gross adds the tax of each line by its rate and rounds once
 */
export function calculateTotal(cartArticle: CartArticle[]): CartTotal {
    let priceNetCostTotal = 0;
    for (const cartArticleItem of cartArticle ?? []) {
        priceNetCostTotal += cartArticleItem.total.net.price_cost;
    }
    const { subtotal, total, discount } = getDiscountedTotal(
        (cartArticle ?? []).map(item => ({
            net: item.total.net.price_sales,
            rate: item.tax_rate.rate,
            discount_net: item.discount?.net ?? null
        }))
    );
    const priceCost = roundToCent(priceNetCostTotal);
    return {
        amount: cartArticle ? getItemAmount(cartArticle) : 0,
        net: {
            price_sales: total.net,
            price_cost: priceCost,
            // an amount like the marge of a line, not a ratio
            marge: roundToCent(total.net - priceCost)
        },
        gross: {
            price_sales: total.gross
        },
        subtotal: {
            net: { price_sales: subtotal.net },
            gross: { price_sales: subtotal.gross }
        },
        discount
    };
}

/**
 * the voucher entered for the cart, checked as `voucher/validate` checks it for its owner - a voucher that can not
 * be redeemed (anymore) gives no discount, `error` tells why
 */
async function getVoucher(cartItem: CartRaw): Promise<{ voucher: Voucher | null; error: string | null }> {
    if (!cartItem.voucher_uuid) {
        return { voucher: null, error: null };
    }
    const voucherRaw = await database.voucher.data.get(cartItem.voucher_uuid);
    if (!voucherRaw) {
        return { voucher: null, error: "voucher_not_found" };
    }
    try {
        // imported when needed - the hook reads the database, which imports this file
        const { default: validate } = await import("@src/scripts/hook/voucher/validate.js");
        const { voucher } = await validate(voucherRaw.code, {
            resource: cartItem.resource,
            resource_uuid: cartItem.resource_uuid
        });
        const articleAllowed = (voucher.article ?? []).map(item => item.uuid);
        const lines = (cartItem.article ?? []) as CartArticle[];
        if (articleAllowed.length > 0 && lines.length > 0 && !lines.some(line => articleAllowed.includes(line.uuid))) {
            return { voucher: null, error: "voucher_article_mismatch" };
        }
        return { voucher, error: null };
    } catch (error) {
        return { voucher: null, error: typeof error === "string" ? error : "voucher_invalid" };
    }
}

/** 
 * the discount of each line the voucher applies to - `null` for the others and without a voucher 
 */
export function applyVoucher(
    cartArticle: CartArticle[] | null,
    voucher: Pick<Voucher, "type" | "value" | "duration"> & { article?: Pick<Article, "uuid">[] | null } | null
): void {
    if (!cartArticle) {
        return;
    }
    if (!voucher) {
        for (const item of cartArticle) {
            item.discount = null;
        }
        return;
    }
    const articleAllowed = (voucher.article ?? []).map(item => item.uuid);
    const discount = allocateDiscount(
        cartArticle.map(item => ({
            net: item.total.net.price_sales,
            rate: item.tax_rate.rate,
            eligible: articleAllowed.length === 0 || articleAllowed.includes(item.uuid)
        })),
        gross => calculate(voucher, gross)
    );
    cartArticle.forEach(function (item, index) {
        item.discount = discount[index] ?? null;
    });
}

function toCartVoucher(voucher: Voucher): CartVoucher {
    return {
        uuid: voucher.uuid,
        code: voucher.code,
        type: voucher.type,
        value: Number(voucher.value),
        duration: voucher.duration
    };
}

export function getItemAmount(cartArticle: CartArticle[]): number {
    let itemAmount = 0;
    for (const cartArticleItem of cartArticle) {
        itemAmount += cartArticleItem.amount;
    }
    return itemAmount;
}

export function sortByAmount(cartArticle: Article[]): CartArticle[] | null {
    if (
        !cartArticle ||
        !Array.isArray(cartArticle) ||
        cartArticle.length === 0
    ) {
        return null;
    }
    const articleSorted = [];
    for (const cartArticleItem of cartArticle) {
        const index = articleSorted.findIndex(function (articleSortedItem) {
            return (
                cartArticleItem.uuid === articleSortedItem.uuid &&
                (cartArticleItem.snapshot
                    ? cartArticleItem.snapshot.comment ===
                          articleSortedItem.comment &&
                      cartArticleItem.snapshot.price_sales ===
                          articleSortedItem.price_sales
                    : true)
            );
        });
        if (index === -1) {
            cartArticleItem.amount = cartArticleItem.snapshot?.amount ?? 1;
            cartArticleItem.comment = cartArticleItem.snapshot?.comment ?? null;
            cartArticleItem.price_sales =
                cartArticleItem.snapshot?.price_sales ??
                cartArticleItem.price_sales;
            cartArticleItem.total = getLineTotal(cartArticleItem as CartArticle);
            articleSorted.push(cartArticleItem);
        } else {
            if (!articleSorted[index]) {
                throw `cart article item at index ${index} not found`;
            }
            articleSorted[index].amount =
                articleSorted[index].amount +
                (cartArticleItem.snapshot?.amount ?? 1);
            articleSorted[index].total = getLineTotal(articleSorted[index] as CartArticle);
        }
    }
    return articleSorted as CartArticle[];
}

/** the totals of a line for all its units - the gross from the net of the line, rounded to cents */
function getLineTotal(
    item: Pick<CartArticle, "price_sales" | "price_cost" | "amount" | "tax_rate">
): CartArticle["total"] {
    const priceSales = item.price_sales * item.amount;
    return {
        net: {
            price_sales: priceSales,
            price_cost: item.price_cost * item.amount,
            marge: (item.price_sales - item.price_cost) * item.amount
        },
        gross: {
            price_sales: roundToCent(priceSales * (1 + item.tax_rate.rate / 100))
        }
    };
}

/** member access rules (of an admin or an extension) may open it to members */
export const memberAccessAllowed = true;
