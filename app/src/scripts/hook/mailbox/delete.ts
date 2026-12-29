import type { MailboxUpdate, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (uuid: ResourceUUID) {
    const mailboxData = await database.mailbox.data.get(uuid);
    if (!mailboxData) {
        throw "can not find mailbox data in cache";
    }
    const mailboxes = await database.mailbox.all.get();
    if (!mailboxes || mailboxes.length === 1) {
        throw "at least one other mailbox needs to be defined to become the default one";
    }
    await handleOnDelete("mailbox", uuid);
    if (mailboxData.default) {
        for (const item of mailboxes) {
            if (item.uuid !== mailboxData.uuid) {
                item.default = true;
                await database.mailbox.data.update(item as MailboxUpdate);
                break;
            }
        }
    }
    await database.mailbox.data.remove(uuid);
    await core.cache.core.initializeResource("mailbox");
    await core.cache.session.rebuild();
}
