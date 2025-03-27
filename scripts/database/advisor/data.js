import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as theme from "../../theme/index.js";
import { Init } from "./config.js";
import { encrypt } from "../../shared/password.js";

async function create(advisorData) {
    const themeActive = await theme.active.get();
    const config = new Init();
    config.custom = themeActive.config.setting?.advisor?.config?.init ?? null;
    const {
        uuid = shared.uuid.create(),
        gender_uuid = null,
        title = null,
        first_name = null,
        last_name = null,
        email,
        password = null,
        business_uuid = null,
        division_uuid = null,
        active = false,
        email_update = false,
        created_by
    } = advisorData;
    for (const key in advisorData) {
        if (advisorData[key] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO advisor (uuid, gender_uuid, title, first_name, last_name, email, password, business_uuid, division_uuid, email_update, active, config, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            gender_uuid,
            title,
            first_name,
            last_name,
            email,
            password ? encrypt(password) : password,
            business_uuid,
            division_uuid,
            email_update,
            active,
            JSON.stringify(config),
            created_by
        ]
    );
}

async function remove(advisorUuid) {
    await connection.query("DELETE FROM advisor WHERE uuid=?", [advisorUuid]);
}

async function get(advisorUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM advisor WHERE uuid=?",
        [advisorUuid]
    );
    return rows.length > 0 ? rows : null;
}

async function getUuid(advisorEmail) {
    const [rows] = await connection.query(
        "SELECT uuid FROM advisor WHERE email=?",
        [advisorEmail]
    );
    return rows.length > 0 ? rows.at(0).uuid : null;
}

async function update(advisorData) {
    const {
        uuid,
        gender_uuid = null,
        title = null,
        first_name = null,
        last_name = null,
        email,
        password = null,
        business_uuid = null,
        division_uuid = null,
        active = false,
        email_update = false,
        updated_by
    } = advisorData;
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
        "UPDATE advisor SET gender_uuid=?, title=?, first_name=?, last_name=?, email=?, password=?, business_uuid=?, division_uuid=?, email_update=?, active=?, updated_by=? WHERE uuid=?",
        [
            gender_uuid,
            title,
            first_name,
            last_name,
            email,
            password ? encrypt(password) : password,
            business_uuid,
            division_uuid,
            email_update,
            active,
            updated_by,
            uuid
        ]
    );
}

async function verifyEmail(email) {
    const [rows] = await connection.query(
        "SELECT * FROM advisor WHERE email=? LIMIT 1",
        [email]
    );
    return typeof rows !== "undefined" && rows.length > 0;
}

export { create, remove, get, getUuid, update, verifyEmail };
