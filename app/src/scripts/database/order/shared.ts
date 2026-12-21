import type {
    Article,
    CartArticleExtendingData,
    ExtendableResource,
    Order,
    OrderArticleSnapshot,
    OrderRaw
} from "@types";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { roundToCent } from "@src/scripts/shared/price.js";
import { getDiscountedTotal } from "@src/scripts/shared/discount.js";

const extendableResources: ExtendableResource[] = [
    {
        resource: "article",
        code: "article"
    },
    {
        resource: "cart",
        code: "cart"
    },
    {
        resource: "payment",
        code: "payment"
    }
];

export async function extend(orderItem: OrderRaw): Promise<Order> {
    await database.shared.data.extend<OrderRaw, Order>(
        orderItem,
        "order",
        extendableResources
    );
    if (orderItem.article) {
        orderItem.total = getOrderTotal(orderItem.article.map((item: { snapshot: OrderArticleSnapshot }) => item.snapshot));
    }
    orderItem.payment_method = orderItem.payment_method_uuid
        ? core.cache.core.findResourceByKey("payment_method", "uuid", orderItem.payment_method_uuid) ?? null
        : null;
    try {
        // may fail if it is a guest order
        orderItem.issuer = core.cache.core.getResourceByKey(
            orderItem.resource,
            "uuid",
            orderItem.resource_uuid
        );
    } catch (error) {}
    database.field.shared.markField("order", orderItem);
    await database.field.shared.extendFieldData(orderItem);
    orderItem._resource = "order";
    return orderItem as Order;
}

/**
 * the totals of an order from the snapshots of its lines: net, gross and the tax of each rate after the discount
 * of a voucher - the same way the cart computes them, so the order costs what the cart cost
 */
export function getOrderTotal(snapshots: OrderArticleSnapshot[]): Order["total"] {
    const taxMap: Record<number, number> = {};
    let amount = 0;
    for (const snapshot of snapshots) {
        const net = snapshot.total.net.price_sales - (snapshot.discount?.net ?? 0);
        const rate = Number(snapshot.tax_rate) || 0;
        taxMap[rate] = (taxMap[rate] ?? 0) + net * (rate / 100);
        amount += snapshot.amount;
    }
    const { subtotal, total, discount } = getDiscountedTotal(
        snapshots.map(snapshot => ({
            net: snapshot.total.net.price_sales,
            rate: snapshot.tax_rate,
            discount_net: snapshot.discount?.net ?? null
        }))
    );
    return {
        net: { price_sales: total.net },
        gross: { price_sales: total.gross },
        tax: Object.entries(taxMap).map(([rate, value]) => ({ rate: parseFloat(rate), total: roundToCent(value) })),
        amount,
        subtotal: {
            net: { price_sales: subtotal.net },
            gross: { price_sales: subtotal.gross }
        },
        discount
    };
}

export function getSnapshotFromArticle(
    article: Article & CartArticleExtendingData
): OrderArticleSnapshot {
    return {
        amount: article.amount,
        price_sales: article.price_sales,
        price_cost: article.price_cost,
        total: {
            net: {
                price_sales: article.amount * (article.price_sales ?? 0),
                price_cost: article.amount * (article.price_cost ?? 0)
            }
        },
        tax_rate: article.tax_rate.rate,
        currency: article.currency.iso_code,
        name: article.name,
        reference_number: article.reference_number,
        comment: article.comment,
        ...(article.discount ? { discount: { net: article.discount.net } } : {})
    };
}

/** member access rules (of an admin or an extension) may open it to members */
export const memberAccessAllowed = true;
