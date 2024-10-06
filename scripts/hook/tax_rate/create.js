import { getResourceByKey, addResource } from "../../core/cache/core.js";
import { create } from "../../database/tax_rate/data.js";
const database = {
    tax_rate: {
        data: {
            create
        }
    }
}
import { create as createUuid } from "../../shared/uuid.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (taxRateData) {
    try {
        const uuid = createUuid();
        taxRateData.uuid = uuid;
        await database.tax_rate.data.create(taxRateData);
        await addResource("tax_rate", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("tax_rate", "uuid", uuid)
    } catch(error) {
        throw error
    }
}