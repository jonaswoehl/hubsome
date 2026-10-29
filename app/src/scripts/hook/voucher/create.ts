import type { Voucher, VoucherInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { assertDuration, assertType, assertUsageLimit, getVoucher, normalizeCode, saveArticles } from "./shared.js";

/**
 * creates a voucher - its code is unique without case, so a code can not be handed out twice
 */
export default async function (voucherData: VoucherInsert): Promise<Voucher> {
    const code = normalizeCode(voucherData.code);
    assertType(voucherData.type);
    if (voucherData.duration !== undefined) {
        assertDuration(voucherData.duration);
    }
    assertUsageLimit(voucherData.usage_limit);
    if (await database.voucher.data.getByCode(code)) {
        throw `voucher code ${code} exists already`;
    }
    const { article, ...voucherColumn } = voucherData;
    const uuid = await database.voucher.data.create({
        ...voucherColumn,
        code,
        value: voucherData.type === "free" ? 0 : Number(voucherData.value ?? 0)
    });
    await saveArticles(uuid, article ?? null);
    await core.cache.core.addResource("voucher", uuid);
    await core.cache.session.rebuild("backend");
    return (await getVoucher(uuid))!;
}
