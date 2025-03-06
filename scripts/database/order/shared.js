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

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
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

/**
 * 
 * @param {import("@hubsome/types").Order} orderItem 
 * @returns {Promise<import("@hubsome/types").Order>}
 */
async function extend (orderItem) {
    try {
        await sharedExtend(orderItem, "order", extendableResources);
        if (orderItem.article) {
            const taxMap = {};
            orderItem.total = {
                net: {
                    price_sales: 0
                },
                gross: {
                    price_sales: 0
                },
                tax: [],
                amount: 0
            }
            for (const item of orderItem.article) {
                orderItem.total.net.price_sales += item.snapshot.total.net.price_sales;
                const tax = item.snapshot.total.net.price_sales * (item.snapshot.tax_rate / 100);
                orderItem.total.gross.price_sales += (item.snapshot.total.net.price_sales + tax);
                if (!taxMap[item.snapshot.tax_rate]) {
                    taxMap[item.snapshot.tax_rate] = 0
                }
                taxMap[item.snapshot.tax_rate] += tax;
                orderItem.total.amount += item.snapshot.amount;
            }
            orderItem.total.net.price_sales = parseFloat(orderItem.total.net.price_sales.toFixed(2));
            orderItem.total.gross.price_sales = parseFloat(orderItem.total.gross.price_sales.toFixed(2));
            for (const [ key, value ] of Object.entries(taxMap)) {
                orderItem.total.tax.push({
                    rate: key,
                    total: value
                })
            }
        }
        try {
            // may fail if it is a guest order
            orderItem.issuer = core.cache.core.getResourceByKey(orderItem.resource, "uuid", orderItem.resource_uuid);
        } catch(error) {};
        markField("order", orderItem);
        await extendFieldData(orderItem);
        orderItem._resource = "order";
        return orderItem
    } catch(error) {
        throw error
    }
}

/**
 * @typedef {object} OrderArticleSnapshot
 * @property {number} amount
 * @property {number} price_sales
 * @property {number} price_cost
 * @property {object} total
 * @property {object} total.net
 * @property {number} total.net.price_sales
 * @property {number} total.net.price_cost
 * @property {number} tax_rate
 * @property {string} currency
 * @property {string} name
 * @property {number | string} reference_number
 * @property {string} comment
 */

/**
 * 
 * @param {import("@hubsome/types").Article & import("@hubsome/types").CartArticleExtendingData} article 
 * @returns {OrderArticleSnapshot}
 */
function getSnapshotFromArticle(article) {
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
    }
}

export {
    extend,
    getSnapshotFromArticle
}