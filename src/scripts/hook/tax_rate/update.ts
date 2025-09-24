import type { TaxRate, TaxRateUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (taxRateData: TaxRateUpdate): Promise<TaxRate> {
    const { uuid } = taxRateData;
    await database.tax_rate.data.update(taxRateData);
    await core.cache.core.updateResource("tax_rate", uuid);
    await core.cache.core.initializeResource("article");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("tax_rate", "uuid", uuid);
}
