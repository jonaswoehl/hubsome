import type { CurrencyInsert, CurrencyRaw, CurrencyUpdate, ResourceUUID } from "@types";

import shared from "@src/scripts/shared/index.js";

import connection from "@src/scripts/database/setup/connection.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function create(
    currencyData: CurrencyInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        iso_code,
        symbol,
    } = currencyData;
    const created_by = getCreatedBy(currencyData);
    await connection.query(
        "INSERT INTO currency (uuid, name, iso_code, symbol, created_by) VALUES ($1, $2, $3, $4, $5)",
        [uuid, name, iso_code, symbol, created_by]
    );
    return uuid;
}

export async function get(
    currencyUuid: ResourceUUID
): Promise<CurrencyRaw | null> {
    const result = await connection.query<CurrencyRaw>(
        "SELECT * FROM currency WHERE uuid = $1",
        [currencyUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(currencyData: CurrencyUpdate): Promise<void> {
    const { uuid, name, iso_code, symbol } = currencyData;
    const updated_by = getUpdatedBy(currencyData);
    await connection.query(
        "UPDATE currency SET name = $1, iso_code = $2, symbol = $3, updated_by = $4 WHERE uuid = $5",
        [name, iso_code, symbol, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM currency WHERE uuid = $1", [uuid]);
}
