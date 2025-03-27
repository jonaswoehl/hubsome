import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import { Init as ConfigInit } from "./config.js";

/**
 *
 * @param {import("@hubsome/types").User} userData
 * @returns {Promise<void>}
 */
async function create(userData) {
    const {
        uuid = shared.uuid.create(),
        gender_uuid = null,
        first_name = null,
        last_name = null,
        email,
        business_uuid = null,
        role_uuid,
        active = false,
        config = new ConfigInit(),
        created_by
    } = userData;
    for (const key in userData) {
        if (userData[key] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO user (uuid, gender_uuid, first_name, last_name, email, business_uuid, role_uuid, active, config, created_by) VALUES ( ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            gender_uuid,
            first_name,
            last_name,
            email,
            business_uuid,
            role_uuid,
            active,
            JSON.stringify(config),
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns {Promise<import("@hubsome/types").User | null>}
 */
async function get(userUuid) {
    const [rows] = await connection.query("SELECT * FROM user WHERE uuid=?", [
        userUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {string} userEmail
 * @returns {Promise<import("@hubsome/types").User | null>}
 */
async function getUuid(userEmail) {
    const [rows] = await connection.query(
        "SELECT uuid FROM user WHERE email=?",
        [userEmail]
    );
    return rows.length > 0 ? rows.at(0).uuid : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns {Promise<void>}
 */
async function remove(userUuid) {
    await connection.query("DELETE FROM user WHERE uuid=?", [userUuid]);
}

/**
 *
 * @param {import("@hubsome/types").User} userData
 * @returns {Promise<void>}
 */
async function update(userData) {
    const {
        uuid,
        gender_uuid = null,
        first_name = null,
        last_name = null,
        email,
        business_uuid = null,
        role_uuid = null,
        email_update = false,
        active = false,
        updated_by
    } = userData;
    for (const key in userData) {
        if (userData[key] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE user SET gender_uuid=?, first_name=?, last_name=?, email=?, business_uuid=?, role_uuid=?, active=?, updated_by=? WHERE uuid=?",
        [
            gender_uuid,
            first_name,
            last_name,
            email,
            business_uuid,
            role_uuid,
            active,
            updated_by,
            uuid
        ]
    );
}

/**
 *
 * @param {string} userEmail
 * @returns {Promise<boolean>}
 */
async function verifyEmail(userEmail) {
    const [rows] = await connection.query("SELECT * FROM user WHERE email=?", [
        userEmail
    ]);
    return rows.length > 0 ? true : false;
}

export { create, get, getUuid, remove, update, verifyEmail };
