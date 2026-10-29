import type { Voucher, VoucherUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { assertDuration, assertType, assertUsageLimit, getVoucher, normalizeCode, saveArticles } from "./shared.js";

/**
 * changes the properties of a voucher it is handed - the ones left out keep their value
 */
export default async function (voucherData: VoucherUpdate): Promise<Voucher> {
    const current = await getVoucher(voucherData.uuid);
    if (!current) {
        throw `voucher ${voucherData.uuid} not found`;
    }
    if (voucherData.type !== undefined) {
        assertType(voucherData.type);
    }
    if (voucherData.duration !== undefined) {
        assertDuration(voucherData.duration);
    }
    assertUsageLimit(voucherData.usage_limit);
    if (voucherData.code !== undefined) {
        const code = normalizeCode(voucherData.code);
        const existing = await database.voucher.data.getByCode(code);
        if (existing && existing.uuid !== current.uuid) {
            throw `voucher code ${code} exists already`;
        }
        voucherData = { ...voucherData, code };
    }
    const { article, ...voucherColumn } = voucherData;
    await database.voucher.data.update(voucherColumn);
    await saveArticles(current.uuid, article);
    await core.cache.core.updateResource("voucher", current.uuid);
    await core.cache.session.rebuild("backend");
    return (await getVoucher(current.uuid))!;
}
