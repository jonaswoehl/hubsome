import type { GuestUpdate, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (uuid: ResourceUUID): Promise<void> {
    const guestData = await database.guest.data.get(uuid);
    if (!guestData) {
        throw "can not find mailbox data in cache";
    }
    await database.guest.data.clear(uuid);
    await core.cache.core.removeResource("guest", guestData.uuid);
}
