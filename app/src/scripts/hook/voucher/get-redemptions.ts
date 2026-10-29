import type { ResourceUUID, VoucherRedemption } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * the redemptions of a voucher - or, with an owner instead (`{ resource, resource_uuid }`), every
 * redemption of that owner
 */
export default async function (
    target: ResourceUUID | { resource: string; resource_uuid: ResourceUUID }
): Promise<VoucherRedemption[]> {
    const rows = typeof target === "string"
        ? await database.voucher_redemption.data.getByVoucher(target)
        : await database.voucher_redemption.data.getByOwner(target.resource, target.resource_uuid);
    return rows.map(item => database.voucher_redemption.shared.extend(item));
}
