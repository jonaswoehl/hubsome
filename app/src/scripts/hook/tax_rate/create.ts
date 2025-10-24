import type { TaxRate, TaxRateInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (taxRateData: TaxRateInsert): Promise<TaxRate> {
    const uuid = await database.tax_rate.data.create(taxRateData);
    await core.cache.core.addResource("tax_rate", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("tax_rate", "uuid", uuid);
}
