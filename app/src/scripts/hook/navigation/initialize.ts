import type { Navigation, NavigationInitialize, NavigationRaw, SectionRaw } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

type StoredSection = SectionRaw & {
    item: NavigationInitialize["section"][number]["item"];
};

/**
 * brings a navigation to the state an extension defines - creates it if it is missing, else overwrites name, title
 * and sections (in the order given, each with its pages and posts in the order given) when they differ. changes made
 * in the backend are therefore reverted on the next call; a navigation meant to be maintained in the backend is
 * created once with `navigation/create` instead
 */
export default async function (navigationData: NavigationInitialize): Promise<Navigation> {
    const { code, created_by } = navigationData;
    if (!code) {
        throw "navigation is missing code";
    }
    if (!created_by) {
        throw "no creating resource defined";
    }
    const title = navigationData.title ?? navigationData.name;
    const section = navigationData.section.map(function (item, index) {
        return {
            title: item.title ?? null,
            subdivided: item.subdivided ?? false,
            position: index + 1,
            item: item.item?.length
                ? item.item.map(function ({ uuid, resource }) {
                    return { uuid, resource };
                })
                : null
        };
    });
    const navigationCurrent =
        (navigationData.uuid ? await database.navigation.data.get(navigationData.uuid) : null) ??
        await database.navigation.data.getByCode(code);
    if (!navigationCurrent) {
        const { uuid } = await hook["navigation/create"]({
            ...(navigationData.uuid ? { uuid: navigationData.uuid } : {}),
            type: navigationData.type,
            code,
            name: navigationData.name,
            title,
            created_by
        });
        return await hook["navigation/update"]({
            uuid,
            type: navigationData.type,
            code,
            name: navigationData.name,
            title,
            updated_by: created_by,
            section
        });
    }
    const sectionCurrent = await getSections(navigationCurrent);
    const unchanged =
        navigationCurrent.type === navigationData.type &&
        navigationCurrent.code === code &&
        navigationCurrent.name === navigationData.name &&
        navigationCurrent.title === title &&
        sectionCurrent.length === section.length &&
        section.every(function (item, index) {
            const current = sectionCurrent[index];
            return (
                current !== undefined &&
                current.title === item.title &&
                current.subdivided === item.subdivided &&
                current.position === item.position &&
                JSON.stringify(current.item ?? null) === JSON.stringify(item.item)
            );
        });
    if (unchanged) {
        return core.cache.core.getResourceByKey("navigation", "uuid", navigationCurrent.uuid);
    }
    return await hook["navigation/update"]({
        uuid: navigationCurrent.uuid,
        type: navigationData.type,
        code,
        name: navigationData.name,
        title,
        updated_by: created_by,
        // existing sections are kept by position (their uuid stays), surplus ones are deleted by the update
        section: section.map(function (item, index) {
            const uuid = sectionCurrent[index]?.uuid;
            return uuid ? { uuid, ...item } : item;
        })
    });
}

/** 
 * the stored sections of a navigation in their order, each with its stored items - missing pages included 
 */
async function getSections(navigation: NavigationRaw): Promise<StoredSection[]> {
    const sectionUuid =
        (await database.resource_has_resource.all.getBySourceResourceAndCode(
            "navigation",
            navigation.uuid,
            "section"
        )) ?? [];
    const sections: StoredSection[] = [];
    for (const uuid of sectionUuid) {
        const section = await database.section.data.get(uuid);
        if (!section) {
            continue;
        }
        const links =
            (await database.resource_has_resource.all.getBySourceResourceAndCode("section", uuid, "item", true)) ?? [];
        sections.push({
            ...section,
            item: links.length > 0
                ? links.map(function ({ target_resource_uuid, target_resource }) {
                    return {
                        uuid: target_resource_uuid,
                        resource: target_resource as "page" | "post"
                    };
                })
                : null
        });
    }
    return sections.sort(function (a, b) {
        return (a.position ?? 0) - (b.position ?? 0);
    });
}
