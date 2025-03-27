import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import { Init as ConfigInit } from "./config.js";
import { encrypt } from "../../shared/password.js";

/**
 *
 * @param {import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate} memberData
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode]
 * @returns {Promise<void>}
 */
async function create(memberData, resourceCode) {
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
        "INSERT INTO ?? (uuid, business_uuid, gender_uuid, first_name, last_name, email, password, slug, page_uuid, sitemap_exclude, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            resourceCode ?? "member",
            uuid,
            business_uuid,
            gender_uuid,
            first_name,
            last_name,
            email,
            password ? encrypt(password) : password,
            slug,
            page_uuid,
            sitemap_exclude,
            JSON.stringify(config),
            active,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} memberUuid
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode]
 * @returns {Promise<import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate | null>}
 */
async function get(memberUuid, resourceCode) {
    const [rows] = await connection.query("SELECT * FROM ?? WHERE uuid=?", [
        resourceCode ?? "member",
        memberUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {string} memberEmail
 * @returns {Promise<import("@hubsome/types").ResourceUUID>}
 */
async function getUuid(memberEmail) {
    const [rows] = await connection.query(
        "SELECT uuid FROM member WHERE email=?",
        [memberEmail]
    );
    return rows.length > 0 ? rows.at(0).uuid : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} memberUuid
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode]
 * @returns {Promise<void>}
 */
async function remove(memberUuid, resourceCode) {
    await connection.query("DELETE FROM ?? WHERE uuid=?", [
        resourceCode ?? "member",
        memberUuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate} memberData
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode]
 * @returns {Promise<void>}
 */
async function update(memberData, resourceCode) {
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
        "UPDATE ?? SET gender_uuid=?, first_name=?, last_name=?, email=?, password=?, business_uuid=?, slug=?, page_uuid=?, sitemap_exclude=?, active=?, updated_by=? WHERE uuid=?",
        [
            resourceCode ?? "member",
            gender_uuid,
            first_name,
            last_name,
            email,
            password ? encrypt(password) : password,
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

/**
 *
 * @param {string} email
 * @returns {Promise<boolean>}
 */
async function verifyEmail(email) {
    const [rows] = await connection.query(
        "SELECT * FROM member WHERE email=? LIMIT 1",
        [email]
    );
    return rows.length > 0;
}

export { create, get, getUuid, remove, update, verifyEmail };
