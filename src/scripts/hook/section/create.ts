import type { ResourceUUID, Section, SectionInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    sectionData: SectionInsert,
    navigationUuid: ResourceUUID
): Promise<Section> {
    const uuid = await database.section.data.create(sectionData);
    await database.resource_has_resource.data.add(
        navigationUuid,
        "navigation",
        uuid,
        "section",
        "section"
    );
    await database.resource_has_resource.all.updateExtendableResources(
        "section",
        sectionData,
        database.section.shared.extendableResources
    );
    return core.cache.core.getResourceByKey("section", "uuid", uuid);
}
