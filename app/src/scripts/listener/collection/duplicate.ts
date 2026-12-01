import type { Collection, CollectionUpdate, Context, ResourceUUID, Slug } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * the first free slug of the copy of a collection: `{slug}-copy`, then `{slug}-copy-2`, … - free as checked by
 * `shared.slug.validate` and not used by another collection (the slug of a collection is unique)
 */
function getSlugCopy(slug: Slug): Slug {
    for (let index = 1; index < 1000; index++) {
        const slugCopy = index === 1 ? `${slug}-copy` : `${slug}-copy-${index}`;
        if (core.cache.core.findResourceByKey("collection", "slug", slugCopy) !== null) {
            continue;
        }
        try {
            shared.slug.validate(slugCopy);
            return slugCopy;
        } catch (error) {
            continue;
        }
    }
    throw `no free slug for a copy of ${slug}`;
}

/**
 * duplicates a collection, e.g. from the resource list: the copy gets the slug with the addition "-copy" - along with
 * the kind and the policies. the pages and posts stay in the original collection, they are assigned on their own. the
 * copy is inactive and no default collection, so it does not go live unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const collection = core.cache.core.getResourceByKey<Collection>("collection", "uuid", options.uuid);
        const { uuid: issuer } = session.getIssuer();
        const slug = getSlugCopy(collection.slug);
        const collectionCreated = await hook["collection/create"]({
            slug,
            type: collection.type,
            published: false,
            created_by: issuer
        });
        if (!collectionCreated) {
            throw "the copy was not created";
        }
        const collectionData: CollectionUpdate = {
            uuid: collectionCreated.uuid,
            slug,
            type: collection.type,
            published: false,
            updated_by: issuer,
            policy: collection.policy?.map(({ uuid }) => uuid) ?? []
        };
        await hook["collection/update"](collectionData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Collection {slug} duplicated as {copy}.", { slug: collection.slug, copy: slug })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the collection: {error}", { error })
        );
        throw error;
    }
}
