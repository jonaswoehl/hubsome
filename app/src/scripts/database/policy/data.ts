import type {
    PolicyInsert,
    PolicyRaw,
    PolicyUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function create(policyData: PolicyInsert): Promise<ResourceUUID> {
    const {
        uuid = createUuid(),
        code,
        name,
        active = false,
    } = policyData;
    const created_by = getCreatedBy(policyData);
    for (const key of ["name", "created_by"]) {
        if (policyData[key as keyof PolicyInsert] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO policy (uuid, code, name, active, created_by) VALUES ($1, $2, $3, $4, $5)",
        [uuid, code, name, active, created_by]
    );
    return uuid;
}

export async function get(policyUuid: ResourceUUID): Promise<PolicyRaw | null> {
    const result = await connection.query<PolicyRaw>(
        "SELECT * FROM policy WHERE uuid = $1",
        [policyUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function remove(policyUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM policy WHERE uuid = $1", [policyUuid]);
}

export async function update(policyData: PolicyUpdate): Promise<void> {
    const { uuid, code, name, active = false } = policyData;
    const inverse = policyData.item === undefined
        ? undefined
        : [...new Set((policyData.item ?? []).filter(item => item.inverse).map(item => item.resource))];
    const updated_by = getUpdatedBy(policyData);
    for (const key of ["uuid", "code", "name", "updated_by"]) {
        if (policyData[key as keyof PolicyUpdate] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE policy SET code = $1, name = $2, active = $3, updated_by = $4, inverse = COALESCE($6::jsonb, inverse) WHERE uuid = $5",
        [code, name, active, updated_by, uuid, inverse === undefined ? null : JSON.stringify(inverse.length > 0 ? inverse : [])]
    );
}
