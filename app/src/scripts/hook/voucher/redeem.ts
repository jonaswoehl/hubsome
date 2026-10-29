import type { ResourceUUID, VoucherRedemption, VoucherRedemptionRaw } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { recordEvent } from "../event/shared.js";
import { getCreatedBy } from "@src/scripts/shared/issuer.js";
import validate from "./validate.js";

export interface VoucherRedeemOptions {
    resource: string;
    resource_uuid: ResourceUUID;
    article_uuid?: ResourceUUID | null;
    order_uuid?: ResourceUUID | null;
    created_by?: ResourceUUID | null;
}

/**
 * redeems a code for an owner: validates it (see `voucher/validate`) and records the redemption. the
 * usage limit is checked again by the insert itself, so two owners redeeming the last use at the same
 * moment can not both get it. records the event `redeem` of the voucher
 */
export default async function (code: string, options: VoucherRedeemOptions): Promise<VoucherRedemption> {
    const { voucher } = await validate(code, options);
    const uuid = shared.uuid.create();
    const createdBy = getCreatedBy({ created_by: options.created_by ?? options.resource_uuid });
    const usageLimit = voucher.usage_limit ?? null;
    const result = await connection.query(
        `INSERT INTO voucher_redemption (uuid, voucher_uuid, resource, resource_uuid, order_uuid, created_by)
         SELECT $1::varchar, $2::varchar, $3::varchar, $4::varchar, $5::varchar, $6::varchar
         WHERE $7::int IS NULL OR (SELECT count(*) FROM voucher_redemption WHERE voucher_uuid = $2::varchar) < $7::int`,
        [uuid, voucher.uuid, options.resource, options.resource_uuid, options.order_uuid ?? null, createdBy, usageLimit]
    );
    if (!result.rowCount) {
        throw "voucher_exhausted";
    }
    await recordEvent({
        resource: "voucher",
        resource_uuid: voucher.uuid,
        event: "redeem",
        created_by: createdBy,
        data: { resource: options.resource, resource_uuid: options.resource_uuid, order_uuid: options.order_uuid ?? null }
    });
    // the backend lists the usage of the cached voucher
    await core.cache.core.updateResource("voucher", voucher.uuid);
    await core.cache.session.rebuild("backend");
    const redemption = await database.voucher_redemption.data.get(uuid);
    return database.voucher_redemption.shared.extend(redemption as VoucherRedemptionRaw);
}
