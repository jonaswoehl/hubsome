import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

export default async function (sectionUuid: ResourceUUID): Promise<void> {
    await database.section.data.remove(sectionUuid);
    await database.resource_has_resource.all.removeResource(
        "section",
        sectionUuid
    );
}
