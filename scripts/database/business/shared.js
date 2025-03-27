import * as country from "../country/index.js";
import { extendFieldData, markField } from "../field/shared.js";
import * as member from "../member/index.js";
import * as membership from "../membership/index.js";
import * as order from "../order/index.js";
import * as api from "../api/index.js";
import { extend as sharedExtend } from "../shared/data.js";

const database = {
    api,
    country,
    member,
    membership,
    order
};

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "advisor",
        code: "advisor"
    },
    {
        resource: "tag",
        code: "tag"
    }
];

/**
 *
 * @param {import("@hubsome/types").Business} businessItem
 * @param {object} [options]
 * @returns {Promise<import("@hubsome/types").Business>}
 */
async function extend(businessItem, options) {
    try {
        businessItem.country = businessItem.country_uuid
            ? await database.country.data.get(businessItem.country_uuid)
            : null;

        await sharedExtend(
            businessItem,
            "business",
            extendableResources,
            options
        );

        businessItem.order = await database.order.all.getByResource(
            "business",
            businessItem.uuid
        );
        if (businessItem.order) {
            for (const order of businessItem.order) {
                await database.order.shared.extend(order);
                businessItem.order.push(order);
            }
        }
        businessItem.api = await database.api.all.getByResource(
            "business",
            businessItem.uuid
        );
        if (businessItem.api) {
            for (const apiItem of businessItem.api) {
                await database.api.shared.extend(apiItem);
                const orderViaAPI = await database.order.all.getByResource(
                    "api",
                    apiItem.uuid
                );
                if (!orderViaAPI) {
                    continue;
                }
                if (!businessItem.order) {
                    businessItem.order = [];
                }
                for (const order of orderViaAPI) {
                    await database.order.shared.extend(order);
                    businessItem.order.push(order);
                }
            }
        }
        markField("business", businessItem);
        await extendFieldData(businessItem);
        businessItem._resource = "business";
        return businessItem;
    } catch (error) {
        throw error;
    }
}

export { extend, extendableResources };
