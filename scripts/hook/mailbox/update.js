import { update, getDefault } from "../../database/mailbox/data.js";
import { extend } from "../../database/mailbox/shared.js";
const database = {
    mailbox: {
        data: {
            update,
            getDefault
        },
        shared: {
            extend
        }
    }
}

import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, updateResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

/**
 * 
 * @param {import("@hubsome/types").Mailbox} mailboxData 
 * @returns {Promise<import("@hubsome/types").Mailbox>}
 */
export default async function (mailboxData) {
    try {
        const {
            uuid
        } = mailboxData;
        const mailboxDefault = await database.mailbox.data.getDefault();
        if (!mailboxDefault) {
            mailboxData.default = true
        } else {
            await database.mailbox.shared.extend(mailboxDefault)
        }
        await database.mailbox.data.update(mailboxData);
        await updateResource("mailbox", uuid);
        if (mailboxData.default && mailboxDefault) {
            mailboxDefault.default = false;
            await database.mailbox.data.update(mailboxDefault);
            await updateResource("mailbox", mailboxDefault.uuid);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("mailbox", "uuid", uuid)
    } catch(error) {
        throw error
    }
}