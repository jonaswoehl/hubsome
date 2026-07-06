import type {
    Member,
    MemberInsert,
    MemberRaw,
    MemberRawTemplate,
    MemberTemplate,
    MemberTemplateInsert,
    MemberTemplateUpdate,
    MemberUpdate,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import format from "pg-format";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { Init as ConfigInit } from "@src/scripts/database/member/config.js";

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
        config = new ConfigInit(),
        active = false,
        created_by
    } = memberData;
    if (!email) {
        throw "missing email";
    }
    if (!created_by) {
        throw "missing created_by";
    }
    await connection.query(
        format("INSERT INTO %I (uuid, business_uuid, gender_uuid, first_name, last_name, email, password, slug, page_uuid, sitemap_exclude, config, active, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)", resourceCode ?? "member"),
        [
            uuid,
            business_uuid,
            gender_uuid,
            first_name,
            last_name,
            email,
            password ? shared.password.encrypt(password) : password,
            slug,
            page_uuid,
            sitemap_exclude,
            JSON.stringify(config),
            active,
            created_by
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
    memberEmail: Member["email"]
): Promise<ResourceUUID | null> {
    const result = await connection.query<(MemberRaw | MemberRawTemplate)>(
        "SELECT uuid FROM member WHERE email = $1",
        [memberEmail]
    );
    return result.rows.length > 0 ? (result.rows.at(0)?.uuid ?? null) : null;
}

export async function remove(
    memberUuid: ResourceUUID,
    resourceCode?: ResourceIdentifier
): Promise<void> {
    await connection.query(format("DELETE FROM %1 WHERE uuid = $1", resourceCode ?? "member"), [memberUuid]);
}

export async function update(
    memberData: MemberUpdate | MemberTemplateUpdate,
    resourceCode?: ResourceIdentifier
): Promise<void> {
    const {
        uuid,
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
        updated_by
    } = memberData;
    if (!uuid) {
        throw "missing uuid";
    }
    if (!email) {
        throw "missing email";
    }
    if (!updated_by) {
        throw "missing updated_by";
    }
    await connection.query(
        format("UPDATE %I SET gender_uuid = $1, first_name = $2, last_name = $3, email = $4, password = $5, business_uuid = $6, slug = $7, page_uuid = $8, sitemap_exclude = $9, active = $10, updated_by = $11 WHERE uuid = $12", resourceCode ?? "member"),
        [
            gender_uuid,
            first_name,
            last_name,
            email,
            password ? shared.password.encrypt(password) : password,
            business_uuid,
            slug,
            page_uuid,
            sitemap_exclude,
            active,
            updated_by,
            uuid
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

export async function setData(memberUuid: ResourceUUID, data: MemberRaw["data"]): Promise<void> {
    await connection.query(
        "UPDATE member SET data = $1 WHERE uuid = $2", 
        [
            JSON.stringify(data),
            memberUuid
        ]
    )
}