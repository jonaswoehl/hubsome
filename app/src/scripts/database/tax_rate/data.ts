import type {
    ResourceUUID,
    TaxRateInsert,
    TaxRateRaw,
    TaxRateUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function get(
    taxRateUuid: ResourceUUID
): Promise<TaxRateRaw | null> {
    const [rows] = await connection.query<TaxRateRaw[]>(
        "SELECT * FROM tax_rate WHERE uuid=?",
        [taxRateUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function create(
    taxRateData: TaxRateInsert
): Promise<ResourceUUID> {
    const { uuid = shared.uuid.create(), name, rate, created_by } = taxRateData;
    await connection.query(
        "INSERT INTO tax_rate (uuid, name, rate, created_by) VALUES (?, ?, ?, ?)",
        [uuid, name, rate, created_by]
    );
    return uuid;
}

export async function update(taxRateData: TaxRateUpdate): Promise<void> {
    const { uuid, name, rate, updated_by } = taxRateData;
    await connection.query(
        "UPDATE tax_rate SET name=?, rate=?, updated_by=? WHERE uuid=?",
        [name, rate, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM tax_rate WHERE uuid=?", [uuid]);
}
