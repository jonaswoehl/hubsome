import { getResourceByKey } from "../../core/cache/core.js";
import { extendFieldData, markField } from "../field/shared.js";
import { extend as sharedExtend } from "../shared/data.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        }
    }
}

const extendableResources = [
    {
        resource: "article",
        code: "article"
    },
    {
        resource: "cart",
        code: "cart"
    }
];

async function extend (orderItem) {
    try {
        await sharedExtend(orderItem, "order", extendableResources);
        if (orderItem.article) {
            const taxMap = {};
            orderItem.total = {
                net: 0,
                gross: 0,
                tax: [],
                amount: 0
            }
            orderItem.amount = 0;
            for (const item of orderItem.article) {
                orderItem.total.net += item.snapshot.price_sales_total;
                const tax = item.snapshot.price_sales_total * (item.snapshot.tax_rate / 100);
                orderItem.total.gross += (item.snapshot.price_sales_total + tax);
                if (!taxMap[item.snapshot.tax_rate]) {
                    taxMap[item.snapshot.tax_rate] = 0
                }
                taxMap[item.snapshot.tax_rate] += tax;
                orderItem.total.amount += item.snapshot.amount;
            }
            for (const [ key, value ] of Object.entries(taxMap)) {
                orderItem.total.tax.push({
                    rate: key,
                    total: value
                })
            }
        }
        orderItem.issuer = core.cache.core.getResourceByKey(orderItem.resource, "uuid", orderItem.resource_uuid);
        markField("order", orderItem);
        await extendFieldData(orderItem);
        orderItem._resource = "order";
    } catch(error) {
        throw error
    }
}

function getSnapshotFromArticle(article) {
    return {
        amount: article.amount,
        price_sales: article.price_sales,
        price_cost: article.price_cost,
        price_sales_total: article.amount * (article.price_sales ?? 0),
        price_cost_total: article.amount * (article.price_cost ?? 0),
        tax_rate: article.tax_rate.rate,
        currency: article.currency.iso_code,
        name: article.name,
        reference_number: article.reference_number,
        comment: article.comment
    }
}

export {
    extend,
    getSnapshotFromArticle
}