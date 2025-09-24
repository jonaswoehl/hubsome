import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

export default async function (sectionUuid: ResourceUUID): Promise<boolean> {
    const sectionData = await database.section.data.get(sectionUuid);
    return sectionData ? true : false;
}
