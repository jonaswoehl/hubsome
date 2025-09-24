import type {
    ResourceUUID,
    SectionInsert,
    SectionRaw,
    SectionUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(
    sectionData: SectionInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        title = null,
        subdivided = false,
        position = null,
        created_by
    } = sectionData;
    await connection.query(
        "INSERT INTO section (uuid, title, subdivided, position, created_by) VALUES (?, ?, ?, ?, ?)",
        [uuid, title, subdivided, position, created_by]
    );
    return uuid;
}

export async function get(
    sectionUuid: ResourceUUID
): Promise<SectionRaw | null> {
    const [rows] = await connection.query<SectionRaw[]>(
        "SELECT * FROM section WHERE uuid=?",
        [sectionUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function update(sectionData: SectionUpdate): Promise<void> {
    const {
        uuid,
        title = null,
        subdivided = false,
        position = null,
        updated_by
    } = sectionData;
    await connection.query(
        "UPDATE section SET title=?, subdivided=?, position=?, updated_by=? WHERE uuid=?",
        [title, subdivided, position, updated_by, uuid]
    );
}

export async function remove(sectionUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM section WHERE uuid=?", [sectionUuid]);
}
