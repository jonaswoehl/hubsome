import type {
    ResourceUUID,
    Unit,
    UnitInsert,
    UnitRaw,
    UnitUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function get(unitUuid: ResourceUUID): Promise<UnitRaw | null> {
    const result = await connection.query<UnitRaw>(
        "SELECT * FROM unit WHERE uuid = $1",
        [unitUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function create(unitData: UnitInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        type,
        symbol,
        created_by
    } = unitData;
    await connection.query(
        "INSERT INTO unit (uuid, name, type, symbol, created_by) VALUES ($1, $2, $3, $4, $5)",
        [uuid, name, type, symbol, created_by]
    );
    return uuid;
}

export async function update(unitData: UnitUpdate): Promise<void> {
    const { uuid, name, type, symbol, updated_by } = unitData;
    await connection.query(
        "UPDATE unit SET name = $1, type = $2, symbol = $3, updated_by = $4 WHERE uuid = $5",
        [name, type, symbol, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM unit WHERE uuid = $1", [uuid]);
}
