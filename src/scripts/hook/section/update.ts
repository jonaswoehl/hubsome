import type { Section, SectionUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (sectionData: SectionUpdate): Promise<Section> {
    await database.section.data.update(sectionData);
    await database.resource_has_resource.all.updateExtendableResources(
        "section",
        sectionData,
        database.section.shared.extendableResources,
        { selector: "uuid" }
    );
    return core.cache.core.getResourceByKey(
        "section",
        "uuid",
        sectionData.uuid
    );
}
