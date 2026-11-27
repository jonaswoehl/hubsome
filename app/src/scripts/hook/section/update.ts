import type { Section, SectionUpdate } from "@src/types/index.js";
import type { SectionItem } from "@src/scripts/database/section/shared.js";

import database from "@src/scripts/database/index.js";

/**
 * updates a section of a navigation along with its pages and posts - sections are not kept in the core cache, the
 * navigation holds them (see hook navigation/update, which rebuilds its cache)
 */
export default async function (sectionData: SectionUpdate & { item?: SectionItem[] | null }): Promise<Section> {
    const { item, ...sectionUpdate } = sectionData;
    await database.section.data.update(sectionUpdate);
    await database.section.shared.writeItems(sectionUpdate.uuid, item);
    const section = await database.section.data.get(sectionUpdate.uuid);
    if (!section) {
        throw `section with uuid ${sectionUpdate.uuid} not found`;
    }
    return database.section.shared.extend(section);
}
