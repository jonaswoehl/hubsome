import type { Mailbox, MailboxUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (mailboxData: MailboxUpdate): Promise<Mailbox> {
    const { uuid } = mailboxData;
    const mailboxDefault = await database.mailbox.data.getDefault();
    if (!mailboxDefault) {
        mailboxData.default = true;
    } else {
        database.mailbox.shared.extend(mailboxDefault);
    }
    await database.mailbox.data.update(mailboxData);
    await core.cache.core.updateResource("mailbox", uuid);
    if (mailboxData.default && mailboxDefault && mailboxDefault.uuid !== uuid) {
        await database.mailbox.data.update({
            ...mailboxDefault,
            default: false,
            updated_by: mailboxData.updated_by
        } as MailboxUpdate);
        await core.cache.core.updateResource("mailbox", mailboxDefault.uuid);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("mailbox", "uuid", uuid);
}
