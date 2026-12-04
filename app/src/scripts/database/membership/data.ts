import type {
    MembershipInsert,
    MembershipRaw,
    MembershipUpdate,
    ResourceUUID
} from "@types";

import setup from "@src/scripts/database/membership/setup.js";
import { toEditorColumnValue } from "@src/scripts/editor/editor.js";
import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function create(
    membershipData: MembershipInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        description_external = null,
        description_internal = null,
    } = membershipData;
    const created_by = getCreatedBy(membershipData);
    await connection.query(
        "INSERT INTO membership (uuid, name, description_external, description_internal, created_by) VALUES ($1, $2, $3, $4, $5)",
        [uuid, name, toEditorColumnValue(setup.column, "description_external", description_external), toEditorColumnValue(setup.column, "description_internal", description_internal), created_by]
    );
    return uuid;
}

export async function get(
    membershipUuid: ResourceUUID
): Promise<MembershipRaw | null> {
    const result = await connection.query<MembershipRaw>(
        "SELECT * FROM membership WHERE uuid = $1",
        [membershipUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(membershipData: MembershipUpdate) {
    const {
        uuid,
        name,
        description_external = null,
        description_internal = null,
    } = membershipData;
    const updated_by = getUpdatedBy(membershipData);
    await connection.query(
        "UPDATE membership SET name = $1, description_external = $2, description_internal = $3, updated_by = $4 WHERE uuid = $5",
        [name, toEditorColumnValue(setup.column, "description_external", description_external), toEditorColumnValue(setup.column, "description_internal", description_internal), updated_by, uuid]
    );
}

export async function remove(membershipUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM membership WHERE uuid = $1", [membershipUuid]);
}
