import type { ResourceUUID, VoucherRedemptionInsert, VoucherRedemptionRaw } from "@types";

import shared from "@src/scripts/shared/index.js";

import connection from "@src/scripts/database/setup/connection.js";
import { getCreatedBy } from "@src/scripts/shared/issuer.js";

export async function get(redemptionUuid: ResourceUUID): Promise<VoucherRedemptionRaw | null> {
    const result = await connection.query<VoucherRedemptionRaw>(
        "SELECT * FROM voucher_redemption WHERE uuid = $1",
        [redemptionUuid]
    );
    return result.rows.at(0) ?? null;
}

export async function create(redemptionData: VoucherRedemptionInsert): Promise<ResourceUUID> {
    const uuid = shared.uuid.create();
    const { voucher_uuid, resource, resource_uuid, order_uuid = null } = redemptionData;
    await connection.query(
        "INSERT INTO voucher_redemption (uuid, voucher_uuid, resource, resource_uuid, order_uuid, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
        [uuid, voucher_uuid, resource, resource_uuid, order_uuid, getCreatedBy(redemptionData)]
    );
    return uuid;
}

/** every redemption of a voucher, the latest first */
export async function getByVoucher(voucherUuid: ResourceUUID): Promise<VoucherRedemptionRaw[]> {
    const result = await connection.query<VoucherRedemptionRaw>(
        "SELECT * FROM voucher_redemption WHERE voucher_uuid = $1 ORDER BY created_at DESC",
        [voucherUuid]
    );
    return result.rows;
}

/** the redemptions of one owner, e.g. a member - of every voucher */
export async function getByOwner(resource: string, resourceUuid: ResourceUUID): Promise<VoucherRedemptionRaw[]> {
    const result = await connection.query<VoucherRedemptionRaw>(
        "SELECT * FROM voucher_redemption WHERE resource = $1 AND resource_uuid = $2 ORDER BY created_at DESC",
        [resource, resourceUuid]
    );
    return result.rows;
}

export async function countByVoucher(voucherUuid: ResourceUUID): Promise<number> {
    const result = await connection.query<{ count: string }>(
        "SELECT count(*) AS count FROM voucher_redemption WHERE voucher_uuid = $1",
        [voucherUuid]
    );
    return Number(result.rows.at(0)?.count ?? 0);
}

export async function deleteByVoucher(voucherUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM voucher_redemption WHERE voucher_uuid = $1", [voucherUuid]);
}
