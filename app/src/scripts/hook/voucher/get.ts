import type { ResourceUUID, Voucher } from "@src/types/index.js";

import { getVoucher } from "./shared.js";

export default async function (voucherUuid: ResourceUUID): Promise<Voucher | null> {
    return getVoucher(voucherUuid);
}
