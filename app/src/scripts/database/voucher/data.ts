import type { ResourceUUID, VoucherInsert, VoucherRaw } from "@types";

import shared from "@src/scripts/shared/index.js";

import connection from "@src/scripts/database/setup/connection.js";
import { getCreatedBy } from "@src/scripts/shared/issuer.js";

export async function get(
    voucherUuid: ResourceUUID
): Promise<VoucherRaw | null> {
    const result = await connection.query<VoucherRaw>(
        "SELECT * FROM voucher WHERE uuid = $1",
        [voucherUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function create(
    voucherData: VoucherInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        code,
        type,
        value,
        description = null,
        active = false,
        config = null,
        start_at = null,
        end_at = null,
    } = voucherData;
    const created_by = getCreatedBy(voucherData);
    await connection.query(
        "INSERT INTO voucher (uuid, code, type, value, description, active, config, start_at, end_at, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
        [
            uuid,
            code,
            type,
            value,
            description,
            active,
            config,
            start_at,
            end_at,
            created_by
        ]
    );
    return uuid;
}
