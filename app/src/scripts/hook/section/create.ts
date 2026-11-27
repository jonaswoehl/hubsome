import type { ResourceUUID, Section, SectionInsert } from "@src/types/index.js";
import type { SectionItem } from "@src/scripts/database/section/shared.js";

import database from "@src/scripts/database/index.js";

/**
 * creates a section of a navigation along with its pages and posts - sections are not kept in the core cache, the
 * navigation holds them (see hook navigation/update, which rebuilds its cache)
 */
export default async function (
    sectionData: SectionInsert & { item?: SectionItem[] | null },
    navigationUuid: ResourceUUID
): Promise<Section> {
    const { item, ...sectionInsert } = sectionData;
    const uuid = await database.section.data.create(sectionInsert);
    await database.resource_has_resource.data.add(
        navigationUuid,
        "navigation",
        uuid,
        "section",
        "section"
    );
    await database.section.shared.writeItems(uuid, item);
    const section = await database.section.data.get(uuid);
    if (!section) {
        throw `section with uuid ${uuid} not found after creating it`;
    }
    return database.section.shared.extend(section);
}
