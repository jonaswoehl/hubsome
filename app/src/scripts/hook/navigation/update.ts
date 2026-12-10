import type { Navigation, NavigationUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function (
    navigationData: NavigationUpdate
): Promise<Navigation> {
    shared.identifier.assert("navigation", navigationData.code, { uuid: navigationData.uuid });
    await database.navigation.data.update(navigationData);
    const sectionUuidOriginal =
        await database.resource_has_resource.all.getBySourceResourceAndCode(
            "navigation",
            navigationData.uuid,
            "section"
        );
    if (!navigationData.updated_by) {
        throw "no updating resource defined";
    }
    if (navigationData.section) {
        for (const section of navigationData.section) {
            const { uuid, title, subdivided, position, item } = section;
            if (uuid) {
                await hook["section/update"]({
                    uuid,
                    title: title ?? null,
                    subdivided: subdivided ?? false,
                    position: position ?? null,
                    item: item ?? null,
                    updated_by: navigationData.updated_by
                });
            } else {
                await hook["section/create"]({
                    title: title ?? null,
                    subdivided: subdivided ?? false,
                    position: position ?? null,
                    item: item ?? null,
                    created_by: navigationData.updated_by
                }, navigationData.uuid);
            }
        }
    }
    if (sectionUuidOriginal) {
        for (const uuidOriginal of sectionUuidOriginal) {
            const stillInNavigation =
                navigationData.section?.some(function (item) {
                    return item.uuid === uuidOriginal;
                }) ?? false;
            if (stillInNavigation) {
                continue;
            }
            await hook["section/delete"](uuidOriginal);
        }
    }
    await core.cache.core.updateResource("navigation", navigationData.uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey(
        "navigation",
        "uuid",
        navigationData.uuid
    );
}
