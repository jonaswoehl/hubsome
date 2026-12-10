import type { InitializeOptions, Navigation, NavigationInitialize, NavigationRaw } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import initialize from "@src/scripts/initialize/index.js";
import { getSections, toSectionDelivered, toSectionUpdate } from "@src/scripts/initialize/navigation.js";

/**
 * brings a navigation to the state an extension defines - creates it if it is missing. with the mode `sync` (the
 * default) name, title and sections (in the order given, each with its pages and posts in the order given) are
 * overwritten when they differ, so changes made in the backend are reverted on the next call. with `merge` a change
 * of the backend is kept, and the backend offers the version of the extension instead
 */
export default async function (
    navigationData: NavigationInitialize,
    options?: InitializeOptions
): Promise<Navigation> {
    const { code, created_by } = navigationData;
    if (!code) {
        throw "navigation is missing code";
    }
    if (!created_by) {
        throw "no creating resource defined";
    }
    const mode = options?.mode ?? "sync";
    const delivered = {
        code,
        type: navigationData.type,
        name: navigationData.name,
        title: navigationData.title ?? navigationData.name,
        section: toSectionDelivered(navigationData.section)
    };
    const navigationCurrent = await find(navigationData, mode);
    if (!navigationCurrent) {
        const { uuid } = await hook["navigation/create"]({
            ...(navigationData.uuid ? { uuid: navigationData.uuid } : {}),
            type: delivered.type,
            code,
            name: delivered.name,
            title: delivered.title,
            created_by
        });
        const navigation = await hook["navigation/update"]({
            uuid,
            type: delivered.type,
            code,
            name: delivered.name,
            title: delivered.title,
            updated_by: created_by,
            section: toSectionUpdate(delivered.section, [])
        });
        if (mode === "merge") {
            await initialize.merge.created(initialize.adapter.navigation!, uuid, delivered, created_by);
        }
        return navigation;
    }
    const { uuid } = navigationCurrent;
    if (mode === "merge") {
        await initialize.merge.merge(initialize.adapter.navigation!, uuid, delivered, created_by);
        return core.cache.core.getResourceByKey("navigation", "uuid", uuid);
    }
    // kept with `sync` from now on - what `merge` kept of it is no longer offered
    await initialize.state.remove("navigation", uuid);
    const sectionCurrent = await getSections(navigationCurrent);
    const unchanged =
        navigationCurrent.type === delivered.type &&
        navigationCurrent.code === code &&
        navigationCurrent.name === delivered.name &&
        navigationCurrent.title === delivered.title &&
        initialize.state.equal(
            sectionCurrent.map(({ title, subdivided, item }) => ({ title: title ?? null, subdivided: subdivided ?? false, item })),
            delivered.section
        );
    if (unchanged) {
        return core.cache.core.getResourceByKey("navigation", "uuid", uuid);
    }
    return await hook["navigation/update"]({
        uuid,
        type: delivered.type,
        code,
        name: delivered.name,
        title: delivered.title,
        updated_by: created_by,
        section: toSectionUpdate(delivered.section, sectionCurrent)
    });
}

/**
 * the navigation by its uuid, else by its code - with `merge` also the one the extension delivered with this code, as
 * the backend may have changed it
 */
async function find(navigationData: NavigationInitialize, mode: string): Promise<NavigationRaw | null> {
    if (navigationData.uuid) {
        const navigation = await database.navigation.data.get(navigationData.uuid);
        if (navigation) {
            return navigation;
        }
    }
    const navigation = await database.navigation.data.getByCode(navigationData.code);
    if (navigation || mode !== "merge") {
        return navigation;
    }
    const record = initialize.state.findDelivered("navigation", navigationData.created_by, "code", navigationData.code);
    return record ? await database.navigation.data.get(record.resource_uuid) : null;
}
