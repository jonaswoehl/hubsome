import type { Guest, GuestUpdate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

export default async function (guestData: GuestUpdate): Promise<Guest> {
    return core.cache.core.getResourceByKey("guest", "uuid", guestData.uuid)
}