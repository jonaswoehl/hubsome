import type {
    MembershipInsert,
    MembershipRaw,
    MembershipUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(
    membershipData: MembershipInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        description_external = null,
        description_internal = null,
        created_by
    } = membershipData;
    await connection.query(
        "INSERT INTO membership (uuid, name, description_external, description_internal, created_by) VALUES (?, ?, ?, ?, ?)",
        [uuid, name, description_external, description_internal, created_by]
    );
    return uuid;
}

export async function get(
    membershipUuid: ResourceUUID
): Promise<MembershipRaw | null> {
    const [rows] = await connection.query<MembershipRaw[]>(
        "SELECT * FROM membership WHERE uuid=?",
        [membershipUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function update(membershipData: MembershipUpdate) {
    const {
        uuid,
        name,
        description_external = null,
        description_internal = null,
        updated_by
    } = membershipData;
    await connection.query(
        "UPDATE membership SET name=?, description_external=?, description_internal=?, updated_by=? WHERE uuid=?",
        [name, description_external, description_internal, updated_by, uuid]
    );
}
