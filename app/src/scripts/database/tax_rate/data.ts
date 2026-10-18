import type {
    ResourceUUID,
    TaxRateInsert,
    TaxRateRaw,
    TaxRateUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function get(
    taxRateUuid: ResourceUUID
): Promise<TaxRateRaw | null> {
    const result = await connection.query<TaxRateRaw>(
        "SELECT * FROM tax_rate WHERE uuid = $1",
        [taxRateUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function create(
    taxRateData: TaxRateInsert
): Promise<ResourceUUID> {
    const { uuid = shared.uuid.create(), name, rate } = taxRateData;
    const created_by = getCreatedBy(taxRateData);
    await connection.query(
        "INSERT INTO tax_rate (uuid, name, rate, created_by) VALUES ($1, $2, $3, $4)",
        [uuid, name, rate, created_by]
    );
    return uuid;
}

export async function update(taxRateData: TaxRateUpdate): Promise<void> {
    const { uuid, name, rate } = taxRateData;
    const updated_by = getUpdatedBy(taxRateData);
    await connection.query(
        "UPDATE tax_rate SET name = $1, rate = $2, updated_by = $3 WHERE uuid = $4",
        [name, rate, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM tax_rate WHERE uuid = $1", [uuid]);
}
