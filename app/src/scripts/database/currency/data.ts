import type { CurrencyInsert, CurrencyRaw, ResourceUUID } from "@types";

import shared from "@src/scripts/shared/index.js";

import connection from "@src/scripts/database/setup/connection.js";

export async function create(
    currencyData: CurrencyInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        iso_code,
        symbol,
        created_by
    } = currencyData;
    await connection.query(
        "INSERT INTO currency (uuid, name, iso_code, symbol, created_by) VALUES (?, ?, ?, ?, ?)",
        [uuid, name, iso_code, symbol, created_by]
    );
    return uuid;
}

export async function get(
    currencyUuid: ResourceUUID
): Promise<CurrencyRaw | null> {
    const [rows] = await connection.query<CurrencyRaw[]>(
        "SELECT * FROM currency WHERE uuid=?",
        [currencyUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}
