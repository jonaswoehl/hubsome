import { update } from "../../database/tax_rate/data.js";
const database = {
    tax_rate: {
        data: {
            update
        }
    }
}

import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, updateResource, initializeResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

/**
 * 
 * @param {import("@hubsome/types").TaxRate} taxRateData 
 * @returns {Promise<import("@hubsome/types").TaxRate>}
 */
export default async function (taxRateData) {
    try {
        const {
            uuid
        } = taxRateData;
        await database.tax_rate.data.update(taxRateData);
        await updateResource("tax_rate", uuid);
        await initializeResource("article");
        await core.cache.session.rebuild();
        return getResourceByKey("tax_rate", "uuid", uuid)
    } catch(error) {
        throw error
    }
}