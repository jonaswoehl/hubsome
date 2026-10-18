import type { GenderInsert, GenderRaw, ResourceUUID } from "@types";

import shared from "@src/scripts/shared/index.js";

import connection from "@src/scripts/database/setup/connection.js";
import { getCreatedBy } from "@src/scripts/shared/issuer.js";

export async function get(genderUuid: ResourceUUID): Promise<GenderRaw | null> {
    const result = await connection.query<GenderRaw>(
        "SELECT * FROM gender WHERE uuid = $1",
        [genderUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function create(genderData: GenderInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        salutation_formal,
        salutation_informal,
    } = genderData;
    const created_by = getCreatedBy(genderData);
    await connection.query(
        "INSERT INTO currency (uuid, name, salutation_formal, salutation_informal, created_by) VALUES ($1, $2, $3, $4, $5)",
        [uuid, name, salutation_formal, salutation_informal, created_by]
    );
    return uuid;
}
