import type {
    Mailbox,
    MailboxInsert,
    MailboxRaw,
    MailboxUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function get(uuid: ResourceUUID): Promise<MailboxRaw | null> {
    const [rows] = await connection.query<MailboxRaw[]>(
        "SELECT * FROM mailbox WHERE uuid=?",
        [uuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function create(
    mailboxData: MailboxInsert
): Promise<ResourceUUID> {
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
        "INSERT INTO mailbox (uuid, title, description, name, email, server, `user`, password, secure, port, `default`, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
    return uuid;
}

export async function update(mailboxData: MailboxUpdate): Promise<void> {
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

export async function remove(mailboxUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM mailbox WHERE uuid=?", [mailboxUuid]);
}

export async function getDefault(): Promise<MailboxRaw | null> {
    const [rows] = await connection.query<MailboxRaw[]>(
        "SELECT * FROM mailbox WHERE `default`=?",
        [true]
    );
    switch (rows.length) {
        case 0:
            return null;
        case 1:
            return rows.at(0) ?? null;
        default:
            throw "multiple default mailboxes found";
    }
}
