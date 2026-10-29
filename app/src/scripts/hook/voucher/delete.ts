import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

/**
 * deletes a voucher - its redemptions stay, they record what an owner was granted
 */
export default async function (voucherUuid: ResourceUUID): Promise<void> {
    await database.voucher.data.remove(voucherUuid);
    await database.resource_has_resource.all.removeResource("voucher", voucherUuid);
    await core.cache.core.initializeResource("voucher");
    await core.cache.session.rebuild("backend");
}
