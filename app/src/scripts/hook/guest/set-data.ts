import type { Guest } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function(guestUuid: Guest["uuid"], data: Guest["data"]) {
    const guestData = await database.guest.data.get(guestUuid);
    if (!guestData) {
        throw `unable to find guest with uuid ${guestUuid}`
    }
    await database.guest.data.setData(guestUuid, data);
    await core.cache.core.updateResource("guest", guestUuid);
    await core.cache.session.rebuild("frontend", guestData.session_id);
}