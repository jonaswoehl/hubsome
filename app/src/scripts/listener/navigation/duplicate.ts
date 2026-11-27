import type { Context, Navigation, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** the columns code and name of a navigation hold up to 50 characters */
const lengthMax = 50;

/**
 * the first free value of a unique property of the copy of a navigation - `getCandidate` returns the value of the
 * attempt (1, 2, 3, …), cut to the length of the column
 */
function getFree(property: "code" | "name", getCandidate: (index: number) => string): string {
    for (let index = 1; index < 1000; index++) {
        const candidate = getCandidate(index).slice(0, lengthMax);
        if (core.cache.core.findResourceByKey("navigation", property, candidate) === null) {
            return candidate;
        }
    }
    throw `no free ${property} for a copy of the navigation`;
}

/**
 * duplicates a navigation, e.g. from the resource list: the copy gets the name with the addition "(Copy)" and the
 * identifier with the addition "_copy" (both are unique) - along with the title and the sections with their pages and
 * posts. a navigation is shown where its identifier is used, so the copy does not appear anywhere until it is used
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const navigation = core.cache.core.getResourceByKey<Navigation>("navigation", "uuid", options.uuid);
        const { uuid: issuer } = session.getIssuer();
        const code = getFree("code", (index) => {
            const suffix = index === 1 ? "_copy" : `_copy_${index}`;
            return `${navigation.code.slice(0, lengthMax - suffix.length)}${suffix}`;
        });
        const nameCopy = locale.translate("{title} (Copy)", { title: navigation.name });
        const name = getFree("name", (index) => (index === 1 ? nameCopy : `${nameCopy} ${index}`));
        const navigationCreated = await hook["navigation/create"]({
            type: navigation.type,
            code,
            name,
            title: navigation.title,
            created_by: issuer
        });
        if (!navigationCreated) {
            throw "the copy was not created";
        }
        // the sections with their pages and posts, in their order and each with its resource (page or post)
        for (const section of navigation.section ?? []) {
            await hook["section/create"]({
                title: section.title,
                subdivided: section.subdivided,
                position: section.position,
                item: section.item?.map(({ uuid, _resource }) => ({ uuid, resource: _resource })) ?? null,
                created_by: issuer
            }, navigationCreated.uuid);
        }
        await core.cache.core.updateResource("navigation", navigationCreated.uuid);
        await core.cache.session.rebuild();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Navigation {name} duplicated as {copy}.", { name: navigation.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the navigation: {error}", { error })
        );
        throw error;
    }
}
