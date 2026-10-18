import type {
    Mailbox,
    MailboxInsert,
    MailboxRaw,
    MailboxUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function get(uuid: ResourceUUID): Promise<MailboxRaw | null> {
    const result = await connection.query<MailboxRaw>(
        "SELECT * FROM mailbox WHERE uuid = $1",
        [uuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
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
    } = mailboxData;
    const created_by = getCreatedBy(mailboxData);
    await connection.query(
        'INSERT INTO mailbox (uuid, title, description, name, email, server, "user", password, secure, port, "default", active, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)',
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
    } = mailboxData;
    const updated_by = getUpdatedBy(mailboxData);
    await connection.query(
        'UPDATE mailbox SET title = $1, description = $2, name = $3, email = $4, server = $5, "user" = $6, password = $7, secure = $8, port = $9, "default" = $10, active = $11, updated_by = $12 WHERE uuid = $13',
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
    await connection.query("DELETE FROM mailbox WHERE uuid = $1", [mailboxUuid]);
}

export async function getDefault(): Promise<MailboxRaw | null> {
    const result = await connection.query<MailboxRaw>(
        'SELECT * FROM mailbox WHERE "default" = $1',
        [true]
    );
    switch (result.rows.length) {
        case 0:
            return null;
        case 1:
            return result.rows.at(0) ?? null;
        default:
            throw "multiple default mailboxes found";
    }
}
