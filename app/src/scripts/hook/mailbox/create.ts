import type { Mailbox, MailboxInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (mailboxData: MailboxInsert): Promise<Mailbox> {
    const uuid = await database.mailbox.data.create(mailboxData);
    await core.cache.core.addResource("mailbox", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("mailbox", "uuid", uuid);
}
