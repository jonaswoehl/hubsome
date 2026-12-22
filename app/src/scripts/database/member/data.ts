import type {
    Member,
    MemberInsert,
    MemberRaw,
    MemberRawTemplate,
    MemberTemplateInsert,
    MemberTemplateUpdate,
    MemberUpdate,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import format from "pg-format";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function create(
    memberData: MemberInsert | MemberTemplateInsert,
    resourceCode?: ResourceIdentifier
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        business_uuid = null,
        gender_uuid = null,
        first_name = null,
        last_name = null,
        email,
        password = null,
        slug = null,
        page_uuid = null,
        sitemap_exclude = false,
        active = false,
        mail_locale = null
    } = memberData;
    const created_by = getCreatedBy(memberData);
    if (!email) {
        throw "missing email";
    }
    if (!created_by) {
        throw "missing created_by";
    }
    await connection.query(
        format("INSERT INTO %I (uuid, business_uuid, gender_uuid, first_name, last_name, email, password, slug, page_uuid, sitemap_exclude, active, created_by, mail_locale) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)", resourceCode ?? "member"),
        [
            uuid,
            business_uuid,
            gender_uuid,
            first_name,
            last_name,
            email,
            password ? await shared.credential.hash(password) : password,
            slug,
            page_uuid,
            sitemap_exclude,
            active,
            created_by,
            mail_locale
        ]
    );
    return uuid;
}

export async function get(
    memberUuid: ResourceUUID,
    resourceCode?: ResourceIdentifier
): Promise<MemberRaw | MemberRawTemplate | null> {
    const result = await connection.query<(MemberRaw | MemberRawTemplate)>(
        format("SELECT * FROM %I WHERE uuid = $1", resourceCode ?? "member"),
        [memberUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getUuid(
    memberEmail: Member["email"],
    resourceCode?: ResourceIdentifier
): Promise<ResourceUUID | null> {
    const result = await connection.query<(MemberRaw | MemberRawTemplate)>(
        format("SELECT uuid FROM %I WHERE email = $1", resourceCode ?? "member"),
        [memberEmail]
    );
    return result.rows.length > 0 ? (result.rows.at(0)?.uuid ?? null) : null;
}

/**
 * reads the stored credential of a member directly from the database  
 * the credential is only ever needed to verify a signin and is masked within the render context
 */
export async function getCredential(
    memberEmail: Member["email"],
    resourceCode?: ResourceIdentifier
): Promise<{ uuid: ResourceUUID; password: string | null } | null> {
    const result = await connection.query<{ uuid: ResourceUUID; password: string | null }>(
        format("SELECT uuid, password FROM %I WHERE email = $1 LIMIT 1", resourceCode ?? "member"),
        [memberEmail]
    );
    return result.rows.at(0) ?? null;
}

/** 
 * gets the stored credential of one account by its uuid - to check the current password of somebody signed in 
 */
export async function getCredentialByUuid(
    memberUuid: ResourceUUID,
    resourceCode?: ResourceIdentifier
): Promise<string | null> {
    const result = await connection.query<{ password: string | null }>(
        format("SELECT password FROM %I WHERE uuid = $1 LIMIT 1", resourceCode ?? "member"),
        [memberUuid]
    );
    return result.rows.at(0)?.password ?? null;
}

export async function remove(
    memberUuid: ResourceUUID,
    resourceCode?: ResourceIdentifier
): Promise<void> {
    await connection.query(format("DELETE FROM %I WHERE uuid = $1", resourceCode ?? "member"), [memberUuid]);
}

export async function update(
    memberData: MemberUpdate | MemberTemplateUpdate,
    resourceCode?: ResourceIdentifier,
    client: Queryable = connection
): Promise<void> {
    const {
        uuid,
        business_uuid = null,
        gender_uuid = null,
        first_name = null,
        last_name = null,
        email,
        slug = null,
        page_uuid = null,
        sitemap_exclude = false,
        active = false,
    } = memberData;
    const updated_by = getUpdatedBy(memberData);
    if (!uuid) {
        throw "missing uuid";
    }
    if (!email) {
        throw "missing email";
    }
    if (!updated_by) {
        throw "missing updated_by";
    }
    await client.query(
        format("UPDATE %I SET gender_uuid = $1, first_name = $2, last_name = $3, email = $4, business_uuid = $5, slug = $6, page_uuid = $7, sitemap_exclude = $8, active = $9, updated_by = $10, mail_locale = COALESCE($12, mail_locale) WHERE uuid = $11", resourceCode ?? "member"),
        [
            gender_uuid,
            first_name,
            last_name,
            email,
            business_uuid,
            slug,
            page_uuid,
            sitemap_exclude,
            active,
            updated_by,
            uuid,
            memberData.mail_locale ?? null
        ]
    );
}

export async function verifyEmail(email: Member["email"]): Promise<void> {
    const result = await connection.query<(MemberRaw | MemberRawTemplate)>(
        "SELECT * FROM member WHERE email = $1 LIMIT 1",
        [email]
    );
    if (result.rows.length === 0) {
        throw `member with email ${email} not found`;
    }
}

export async function setData(
    memberUuid: ResourceUUID,
    data: MemberRaw["data"],
    resourceCode?: ResourceIdentifier
): Promise<void> {
    await connection.query(
        format("UPDATE %I SET data = $1 WHERE uuid = $2", resourceCode ?? "member"),
        [
            JSON.stringify(data),
            memberUuid
        ]
    )
}
