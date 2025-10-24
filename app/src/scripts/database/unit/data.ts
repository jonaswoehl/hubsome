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
    const [rows] = await connection.query<UnitRaw[]>(
        "SELECT * FROM unit WHERE uuid=?",
        [unitUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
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
        "INSERT INTO unit (uuid, name, type, symbol, created_by) VALUES (?, ?, ?, ?, ?)",
        [uuid, name, type, symbol, created_by]
    );
    return uuid;
}

export async function update(unitData: UnitUpdate): Promise<void> {
    const { uuid, name, type, symbol, updated_by } = unitData;
    await connection.query(
        "UPDATE unit SET name=?, type=?, symbol=?, updated_by=? WHERE uuid=?",
        [name, type, symbol, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM unit WHERE uuid=?", [uuid]);
}
