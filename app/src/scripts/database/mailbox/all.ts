import type { MailboxRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<MailboxRaw[] | null> {
    const result = await connection.query<MailboxRaw>(
        "SELECT * FROM mailbox"
    );
    return result.rows.length > 0 ? result.rows : null;
}
