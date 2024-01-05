import { create, remove } from "../../database/mailbox/data.js";
const database = {
    mailbox: {
        data: {
            create,
            remove
        }
    }
}
import { create as createUuid } from "../../shared/uuid.js";
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseMailbox } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

import { fromMailbox, verify } from "../../email/connection.js";

export default async function (mailboxData) {
    try {
        const uuid = createUuid();
        mailboxData.uuid = uuid;
        await database.mailbox.data.create(mailboxData);
        await initializeDatabaseMailbox();
        await core.cache.session.rebuild();
        const mailboxCreated = getResourceByKey("mailbox", "uuid", uuid);
        try {
            await verify(mailboxCreated);
            console.log("mailbox verified")
        } catch(error) {
            await database.mailbox.data.remove(uuid);
            await initializeDatabaseMailbox();
            await core.cache.session.rebuild();
            throw error
        }
        return mailboxCreated
    } catch(error) {
        throw error
    }
}