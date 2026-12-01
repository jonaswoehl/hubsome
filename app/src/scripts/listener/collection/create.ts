import type { CollectionInsert, Context, ListenerTarget } from "@src/types/index.js";

import { completeCreate, validateCollectionSlug } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const collectionData: CollectionInsert = {
            slug: getValueFromTarget("slug", target, "string") ,
            type: getValueFromTarget("type", target, "string"),
            published: false,
            created_by
        };
        validateCollectionSlug(collectionData.slug);
        await hook["collection/create"](collectionData);
        await completeCreate(client, "collection");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Collection {slug} created successfully.", { slug: collectionData.slug })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the collection: {error}", { error })
        );
        throw error;
    }
}
