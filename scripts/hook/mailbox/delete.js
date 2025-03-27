import { update, remove } from "../../database/mailbox/data.js";
const database = {
    mailbox: {
        data: {
            update,
            remove
        }
    }
};

import { rebuild } from "../../core/cache/session.js";
import {
    initializeResource,
    getResourceByKey,
    get
} from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
export default async function (uuid) {
    try {
        const mailboxData = getResourceByKey("mailbox", "uuid", uuid);
        if (!mailboxData) {
            throw "can not find mailbox data in cache";
        }
        const mailboxes = get("mailbox");
        if (mailboxes.length === 1) {
            throw "need at least one mailbox defined";
        }
        if (mailboxData.default) {
            for (const item of mailboxes) {
                if (item.uuid !== mailboxData.uuid) {
                    item.default = true;
                    await database.mailbox.data.update(item);
                    break;
                }
            }
        }
        await database.mailbox.data.remove(uuid);
        await initializeResource("mailbox");
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
