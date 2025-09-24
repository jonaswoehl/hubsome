import type { ResourceUUID, VoucherInsert, VoucherRaw } from "@types";

import shared from "@src/scripts/shared/index.js";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(
    voucherUuid: ResourceUUID
): Promise<VoucherRaw | null> {
    const [rows] = await connection.query<VoucherRaw[]>(
        "SELECT * FROM voucher WHERE uuid=?",
        [voucherUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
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
        created_by
    } = voucherData;
    await connection.query(
        "INSERT INTO voucher (uuid, code, type, value, description, active, config, start_at, end_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
