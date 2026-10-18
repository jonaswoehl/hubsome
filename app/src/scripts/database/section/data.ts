import type {
    ResourceUUID,
    SectionInsert,
    SectionRaw,
    SectionUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function create(
    sectionData: SectionInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        title = null,
        subdivided = false,
        position = null,
    } = sectionData;
    const created_by = getCreatedBy(sectionData);
    await connection.query(
        "INSERT INTO section (uuid, title, subdivided, position, created_by) VALUES ($1, $2, $3, $4, $5)",
        [uuid, title, subdivided, position, created_by]
    );
    return uuid;
}

export async function get(
    sectionUuid: ResourceUUID
): Promise<SectionRaw | null> {
    const result = await connection.query<SectionRaw>(
        "SELECT * FROM section WHERE uuid = $1",
        [sectionUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(sectionData: SectionUpdate): Promise<void> {
    const {
        uuid,
        title = null,
        subdivided = false,
        position = null,
    } = sectionData;
    const updated_by = getUpdatedBy(sectionData);
    await connection.query(
        "UPDATE section SET title = $1, subdivided = $2, position = $3, updated_by = $4 WHERE uuid = $5",
        [title, subdivided, position, updated_by, uuid]
    );
}

export async function remove(sectionUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM section WHERE uuid = $1", [sectionUuid]);
}
