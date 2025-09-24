import type { MailboxRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<MailboxRaw[] | null> {
    const [rows] = await connection.query<MailboxRaw[]>(
        "SELECT * FROM mailbox"
    );
    return rows.length > 0 ? rows : null;
}
