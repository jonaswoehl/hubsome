import type {
    MemberRaw,
    MemberRawTemplate,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(
    resourceCode?: ResourceIdentifier
): Promise<(MemberRaw | MemberRawTemplate)[] | null> {
    const [rows] = await connection.query<(MemberRaw | MemberRawTemplate)[]>(
        "SELECT * FROM ??",
        [resourceCode ?? "member"]
    );
    return rows.length > 0 ? rows : null;
}

export async function getActive(): Promise<
    (MemberRaw | MemberRawTemplate)[] | null
> {
    const [rows] = await connection.query<(MemberRaw | MemberRawTemplate)[]>(
        "SELECT * FROM member WHERE active=?",
        [true]
    );
    return rows.length > 0 ? rows : null;
}

export async function getByBusiness(
    businessUuid: ResourceUUID
): Promise<(MemberRaw | MemberRawTemplate)[] | null> {
    const [rows] = await connection.query<(MemberRaw | MemberRawTemplate)[]>(
        "SELECT * FROM member WHERE business_uuid=?",
        [businessUuid]
    );
    return rows.length > 0 ? rows : null;
}
