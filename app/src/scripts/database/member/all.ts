import type {
    MemberRaw,
    MemberRawTemplate,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import format from "pg-format";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(
    resourceCode?: ResourceIdentifier
): Promise<(MemberRaw | MemberRawTemplate)[] | null> {
    const result = await connection.query<(MemberRaw | MemberRawTemplate)>(
        format("SELECT * FROM %I", resourceCode ?? "member")
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getActive(): Promise<
    (MemberRaw | MemberRawTemplate)[] | null
> {
    const result = await connection.query<(MemberRaw | MemberRawTemplate)>(
        "SELECT * FROM member WHERE active = $1",
        [true]
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByBusiness(
    businessUuid: ResourceUUID
): Promise<(MemberRaw | MemberRawTemplate)[] | null> {
    const result = await connection.query<(MemberRaw | MemberRawTemplate)>(
        "SELECT * FROM member WHERE business_uuid = $1",
        [businessUuid]
    );
    return result.rows.length > 0 ? result.rows : null;
}
