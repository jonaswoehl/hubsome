import type { ExtendableResource, Section, SectionRaw } from "@types";

import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "page",
        code: "item"
    },
    {
        resource: "post",
        code: "item"
    }
];

export async function extend(sectionItem: SectionRaw): Promise<Section> {
    await sharedExtend(sectionItem, "section", extendableResources);
    sectionItem._resource = "section";
    return sectionItem as Section;
}
