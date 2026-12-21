import type { Guest, GuestInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import { getConfigInit } from "@src/scripts/theme/config-init.js";

export default async function (guestData: GuestInsert): Promise<Guest> {
    const uuid = await database.guest.data.create({
        uuid: guestData.uuid ?? shared.uuid.create(),
        session_id: guestData.session_id,
        data: guestData.data ?? getConfigInit("guest")
    });
    await core.cache.core.addResource("guest", uuid);
    return core.cache.core.getResourceByKey("guest", "uuid", uuid)
}