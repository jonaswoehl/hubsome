import type { Guest, GuestInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (guestData: GuestInsert): Promise<Guest> {
    const uuid = await database.guest.data.create({
        uuid: guestData.uuid ?? shared.uuid.create(),
        session_id: guestData.session_id
    });
    await core.cache.core.addResource("guest", uuid);
    return core.cache.core.getResourceByKey("guest", "uuid", uuid)
}