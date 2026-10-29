import type { ResourceUUID, VoucherInsert, VoucherRaw, VoucherUpdate } from "@types";

import shared from "@src/scripts/shared/index.js";

import connection from "@src/scripts/database/setup/connection.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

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
        usage_limit = null,
        duration = "forever",
        start_at = null,
        end_at = null,
    } = voucherData;
    const created_by = getCreatedBy(voucherData);
    await connection.query(
        "INSERT INTO voucher (uuid, code, type, value, description, active, usage_limit, duration, start_at, end_at, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)",
        [
            uuid,
            code,
            type,
            value,
            description,
            active,
            usage_limit,
            duration,
            start_at,
            end_at,
            created_by
        ]
    );
    return uuid;
}

/** the voucher of a code - codes are compared without case, as people type them */
export async function getByCode(code: string): Promise<VoucherRaw | null> {
    const result = await connection.query<VoucherRaw>(
        "SELECT * FROM voucher WHERE lower(code) = lower($1)",
        [code.trim()]
    );
    return result.rows.at(0) ?? null;
}

/** a redemption of a voucher, as the backend lists it */
export interface VoucherRedemptionSummaryItem {
    resource: string;
    resource_uuid: ResourceUUID;
    order_uuid: ResourceUUID | null;
    created_at: Date;
}

/** how often a voucher was redeemed in total, and its latest redemptions - newest first */
export async function getRedemptionSummary(
    voucherUuid: ResourceUUID,
    limit = 50
): Promise<{ usage_count: number; redemption: VoucherRedemptionSummaryItem[] }> {
    const result = await connection.query<VoucherRedemptionSummaryItem & { total: string }>(
        `SELECT resource, resource_uuid, order_uuid, created_at, count(*) OVER () AS total
         FROM voucher_redemption WHERE voucher_uuid = $1 ORDER BY created_at DESC LIMIT $2`,
        [voucherUuid, limit]
    );
    return {
        usage_count: Number(result.rows.at(0)?.total ?? 0),
        redemption: result.rows.map(({ total, ...rest }) => rest)
    };
}

/** writes the fields it is handed - the ones left out keep their value */
export async function update(voucherData: VoucherUpdate): Promise<void> {
    const column = ["code", "type", "value", "description", "active", "usage_limit", "duration", "start_at", "end_at"] as const;
    const set: string[] = [];
    const value: unknown[] = [];
    for (const name of column) {
        if (voucherData[name] === undefined) {
            continue;
        }
        value.push(voucherData[name]);
        set.push(`${name} = $${value.length}`);
    }
    value.push(getUpdatedBy(voucherData));
    set.push(`updated_by = $${value.length}`, "updated_at = CURRENT_TIMESTAMP");
    value.push(voucherData.uuid);
    await connection.query(`UPDATE voucher SET ${set.join(", ")} WHERE uuid = $${value.length}`, value);
}

export async function remove(voucherUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM voucher WHERE uuid = $1", [voucherUuid]);
}
