import type { MemberAccess, MemberAccessRecord } from "@types";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy } from "@src/scripts/shared/issuer.js";

export async function getByResource(resource: string): Promise<MemberAccessRecord | null> {
    const result = await connection.query<MemberAccessRecord>("SELECT * FROM member_access WHERE resource = $1", [resource]);
    return result.rows.at(0) ?? null;
}

/**
 * stores the rules of a resource - a new row, or the one there is changed
 */
export async function set(resource: string, rule: MemberAccess | false, issuer: { created_by: string }): Promise<void> {
    const by = getCreatedBy(issuer);
    await connection.query(
        `INSERT INTO member_access (uuid, resource, rule, created_by) VALUES ($1, $2, $3, $4)
         ON CONFLICT (resource) DO UPDATE SET rule = EXCLUDED.rule, updated_by = $4, updated_at = CURRENT_TIMESTAMP`,
        [shared.uuid.create(), resource, JSON.stringify(rule), by]
    );
}

export async function remove(resource: string): Promise<void> {
    await connection.query("DELETE FROM member_access WHERE resource = $1", [resource]);
}

/** 
 * the rules with the new id of a field - whoever set them stays 
 */
export async function updateRule(resource: string, rule: MemberAccess | false, client: Queryable = connection): Promise<void> {
    await client.query("UPDATE member_access SET rule = $2 WHERE resource = $1", [resource, JSON.stringify(rule)]);
}

/**
 * stores the rules `rename` changes, e.g. after the id of a field or the code of a resource changed - whoever set them
 * stays. `rename` returns the same object for rules it does not change
 */
export async function renameRule(rename: (resource: string, rule: MemberAccess | false) => MemberAccess | false, client: Queryable = connection): Promise<void> {
    const { rows } = await client.query<{ resource: string; rule: MemberAccess | false }>("SELECT resource, rule FROM member_access");
    for (const { resource, rule } of rows) {
        const renamed = rename(resource, rule);
        if (renamed !== rule) {
            await updateRule(resource, renamed, client);
        }
    }
}
