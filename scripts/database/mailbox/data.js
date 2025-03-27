import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<import("@hubsome/types").Mailbox[] | null>}
 */
async function get(uuid) {
    const [rows] = await connection.query(
        "SELECT * FROM mailbox WHERE uuid=?",
        [uuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Mailbox} mailboxData
 * @returns {Promise<void>}
 */
async function create(mailboxData) {
    const {
        uuid = shared.uuid.create(),
        title,
        description = null,
        name = null,
        email = null,
        server = null,
        user = null,
        password = null,
        secure = true,
        port = 465,
        default: isDefault = false,
        active = false,
        created_by
    } = mailboxData;
    await connection.query(
        "INSERT INTO mailbox (uuid, title, description, name, email, server, user, password, secure, port, `default`, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            title,
            description,
            name,
            email,
            server,
            user,
            password ? shared.password.encrypt(password) : null,
            secure,
            port,
            isDefault,
            active,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").Mailbox} mailboxData
 * @returns {Promise<void>}
 */
async function update(mailboxData) {
    const {
        uuid = shared.uuid.create(),
        title = null,
        description = null,
        name = null,
        email = null,
        server = null,
        user = null,
        password = null,
        secure = true,
        port = 465,
        default: isDefault,
        active = false,
        updated_by
    } = mailboxData;
    await connection.query(
        "UPDATE mailbox SET title=?, description=?, name=?, email=?, server=?, user=?, password=?, secure=?, port=?, `default`=?, active=?, updated_by=? WHERE uuid=?",
        [
            title,
            description,
            name,
            email,
            server,
            user,
            password ? shared.password.encrypt(password) : null,
            secure,
            port,
            isDefault,
            active,
            updated_by,
            uuid
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} mailboxUuid
 * @returns {Promise<void>}
 */
async function remove(mailboxUuid) {
    await connection.query("DELETE FROM mailbox WHERE uuid=?", [mailboxUuid]);
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Mailbox | null>}
 */
async function getDefault() {
    const [rows] = await connection.query(
        "SELECT * FROM mailbox WHERE `default`=?",
        [true]
    );
    switch (rows.length) {
        case 0:
            return null;
        case 1:
            return rows.at(0);
        default:
            throw "multiple default mailboxes found";
    }
}

export { create, get, getDefault, update, remove };
