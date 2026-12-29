import type {
    Article,
    CartArticleExtendingData,
    ExtendableResource,
    InvoiceRaw,
    Order,
    OrderArticle,
    OrderArticleSnapshot,
    OrderRaw,
    PaymentMethod,
    ResourceUUID
} from "@types";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { findOpenInvoice } from "@src/scripts/database/invoice/shared.js";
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

/** what `prefetch` read for an order of `all.get` - taken by its `extend` */
const prefetched = new WeakMap<OrderRaw, { invoice: InvoiceRaw[]; payment_method: PaymentMethod | null | undefined }>();

/**
 * reads the invoices of many orders, and the payment methods the cache does not hold yet, at once - the cache of the
 * orders is built without a query per order
 */
export async function prefetch(orders: OrderRaw[]): Promise<void> {
    const invoices = await database.invoice.data.getByOrders(orders.map(item => item.uuid));
    const paymentMethods = new Map<string, PaymentMethod | null>();
    for (const uuid of new Set(orders.map(item => item.payment_method_uuid).filter((item): item is string => !!item))) {
        if (!core.cache.core.findResourceByKey("payment_method", "uuid", uuid)) {
            paymentMethods.set(uuid, await getPaymentMethod(uuid));
        }
    }
    for (const order of orders) {
        prefetched.set(order, {
            invoice: invoices.get(order.uuid) ?? [],
            payment_method: order.payment_method_uuid ? paymentMethods.get(order.payment_method_uuid) : null
        });
    }
}

export async function extend(orderItem: OrderRaw): Promise<Order> {
    const known = prefetched.get(orderItem);
    prefetched.delete(orderItem);
    await database.shared.data.extend<OrderRaw, Order>(
        orderItem,
        "order",
        extendableResources
    );
    if (orderItem.article) {
        orderItem.total = getOrderTotal(orderItem.article.map((item: { snapshot: OrderArticleSnapshot }) => item.snapshot));
    }
    const invoices = known?.invoice ?? await database.invoice.data.getByOrder(orderItem.uuid);
    orderItem.invoice = invoices.length > 0
        ? invoices.map(({ uuid, reference_number, type, invoice_uuid, created_at }) => ({ uuid, reference_number, type, invoice_uuid, created_at }))
        : null;
    orderItem.invoice_open = findOpenInvoice(invoices)?.uuid ?? null;
    orderItem.payment_method = orderItem.payment_method_uuid
        ? core.cache.core.findResourceByKey("payment_method", "uuid", orderItem.payment_method_uuid)
            ?? (known ? known.payment_method ?? null : await getPaymentMethod(orderItem.payment_method_uuid))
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
 * the payment method from the database - on boot the orders are cached before the payment methods 
 */
async function getPaymentMethod(uuid: string) {
    const row = await database.payment_method.data.get(uuid);
    return row ? await database.payment_method.shared.extend(row as unknown as PaymentMethod) : null;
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

/**
 * the line of an order whose article was deleted - the order still says what was bought, for its totals and invoices
 */
export function getDeletedArticle(uuid: ResourceUUID, snapshot: OrderArticleSnapshot): OrderArticle {
    return { uuid, snapshot, deleted: true, _resource: "article" } as OrderArticle;
}

/** member access rules (of an admin or an extension) may open it to members */
export const memberAccessAllowed = true;
