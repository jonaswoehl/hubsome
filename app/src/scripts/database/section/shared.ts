import type { ResourceUUID, Section, SectionRaw, Site } from "@types";

import database from "@src/scripts/database/index.js";

/** a page or post of a section, in the order the section lists them */
export type SectionItem = {
    uuid: ResourceUUID;
    resource: "page" | "post";
};

/**
 * writes the pages and posts of a section (code "item") in their order - each with its own resource. a generic
 * extendable resource can not do this: its list holds one resource per code, so page and post under the same code
 * would overwrite each other and every item would be stored as the last one
 */
export async function writeItems(sectionUuid: ResourceUUID, item: SectionItem[] | null | undefined): Promise<void> {
    await database.resource_has_resource.all.update(
        "section",
        sectionUuid,
        "item",
        item?.map(({ uuid, resource }) => ({
            target_resource_uuid: uuid,
            target_resource: resource,
            config: null
        })) ?? null
    );
}

export async function extend(sectionItem: SectionRaw): Promise<Section> {
    const links = await database.resource_has_resource.all.getBySourceResourceAndCode(
        "section",
        sectionItem.uuid,
        "item",
        true
    );
    const item: Site[] = [];
    for (const { target_resource, target_resource_uuid } of links ?? []) {
        switch (target_resource) {
            case "page": {
                const page = await database.page.data.get(target_resource_uuid);
                if (page) {
                    item.push(await database.page.shared.extend(page) as Site);
                }
                break;
            }
            case "post": {
                const post = await database.post.data.get(target_resource_uuid);
                if (post) {
                    item.push(await database.post.shared.extend(post) as Site);
                }
                break;
            }
        }
    }
    const section = sectionItem as Section;
    section.item = item.length > 0 ? item : null;
    section._resource = "section";
    return section;
}
