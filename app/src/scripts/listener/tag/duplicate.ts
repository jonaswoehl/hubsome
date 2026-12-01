import type { Context, ResourceUUID, Tag, TagUpdate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** the length of the column name of a tag */
const nameLengthMax = 50;
/** the length of the column slug of a tag */
const slugLengthMax = 50;

/**
 * duplicates a tag, e.g. from the resource list: name and slug are unique, so the copy gets the name with the addition
 * "(Copy)" and the slug with the addition "-copy" - along with the description and whether it is internal. the copy
 * is inactive, so it does not go live unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const tag = core.cache.core.getResourceByKey<Tag>("tag", "uuid", options.uuid);
        const tagAll = core.cache.core.get<Tag>("tag") ?? [];
        const { uuid: issuer } = session.getIssuer();
        const name = getNameCopy(
            (title) => locale.translate("{title} (Copy)", { title }),
            tag.name,
            (nameCopy) => tagAll.some(item => item.name === nameCopy)
        );
        // the slugs of tags are only unique among the tags - an internal tag may have none
        const slug = tag.slug
            ? getSlugCopy(tag.slug, (slugCopy) => tagAll.some(item => item.slug === slugCopy))
            : null;
        const tagCreated = await hook["tag/create"]({
            name,
            slug,
            internal: tag.internal,
            published: false,
            created_by: issuer
        });
        const tagData: TagUpdate = {
            uuid: tagCreated.uuid,
            name,
            slug,
            description: tag.description,
            internal: tag.internal,
            published: false,
            updated_by: issuer
        };
        await hook["tag/update"](tagData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Tag {name} duplicated as {copy}.", { name: tag.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the tag: {error}", { error })
        );
        throw error;
    }
}

/**
 * the first free name of a copy: "{title} (Copy)", then "{title} (Copy) 2", … - the title is shortened to fit the column
 */
function getNameCopy(translate: (title: string) => string, title: string, isTaken: (name: string) => boolean): string {
    for (let index = 1; index < 1000; index++) {
        const suffix = index === 1 ? "" : ` ${index}`;
        let nameCopy = translate(title) + suffix;
        if (nameCopy.length > nameLengthMax) {
            const overflow = nameCopy.length - nameLengthMax;
            nameCopy = translate(title.slice(0, Math.max(1, title.length - overflow - 1)) + "…") + suffix;
        }
        if (!isTaken(nameCopy)) {
            return nameCopy;
        }
    }
    throw `no free name for a copy of ${title}`;
}

/**
 * the first free slug of a copy: `{slug}-copy`, then `{slug}-copy-2`, … - shortened to fit the column
 */
function getSlugCopy(slug: string, isTaken: (slug: string) => boolean): string {
    for (let index = 1; index < 1000; index++) {
        const suffix = index === 1 ? "-copy" : `-copy-${index}`;
        const slugCopy = slug.slice(0, slugLengthMax - suffix.length) + suffix;
        if (!isTaken(slugCopy)) {
            return slugCopy;
        }
    }
    throw `no free slug for a copy of ${slug}`;
}
