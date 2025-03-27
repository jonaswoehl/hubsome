import { create, remove } from "../../database/mailbox/data.js";
const database = {
    mailbox: {
        data: {
            create,
            remove
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";
import { rebuild } from "../../core/cache/session.js";
import {
    getResourceByKey,
    addResource,
    initializeResource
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
 * @param {import("@hubsome/types").Mailbox} mailboxData
 * @returns {Promise<import("@hubsome/types").Mailbox>} the created mailbox dataset taken from the core cache
 */
export default async function (mailboxData) {
    try {
        const uuid = createUuid();
        mailboxData.uuid = uuid;
        await database.mailbox.data.create(mailboxData);
        await addResource("mailbox", uuid);
        await core.cache.session.rebuild();
        const mailboxCreated = getResourceByKey("mailbox", "uuid", uuid);
        return mailboxCreated;
    } catch (error) {
        throw error;
    }
}
