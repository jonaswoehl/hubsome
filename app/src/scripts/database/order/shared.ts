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
        const taxMap: Record<number, number> = {};
        orderItem.total = {
            net: {
                price_sales: 0
            },
            gross: {
                price_sales: 0
            },
            tax: [],
            amount: 0
        };
        for (const item of orderItem.article) {
            orderItem.total.net.price_sales +=
                item.snapshot.total.net.price_sales;
            const tax =
                item.snapshot.total.net.price_sales *
                (item.snapshot.tax_rate / 100);
            orderItem.total.gross.price_sales +=
                item.snapshot.total.net.price_sales + tax;
            const rate = item.snapshot.tax_rate;
            const existingTax = taxMap[rate] || 0;
            taxMap[rate] = existingTax + tax;
            orderItem.total.amount += item.snapshot.amount;
        }
        orderItem.total.net.price_sales = roundToCent(
            orderItem.total.net.price_sales
        );
        orderItem.total.gross.price_sales = roundToCent(
            orderItem.total.gross.price_sales
        );
        for (const [key, value] of Object.entries(taxMap)) {
            orderItem.total.tax.push({
                rate: parseFloat(key),
                total: value
            });
        }
    }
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
        comment: article.comment
    };
}

/** member access rules (of an admin or an extension) may open it to members */
export const memberAccessAllowed = true;
