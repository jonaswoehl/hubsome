import type { CollectionUpdate, Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { validateCollectionSlug } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const collectionData: CollectionUpdate = {
            uuid,
            slug: getValueFromTarget("slug", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            published: getValueFromTarget("published", target, "boolean"),
            updated_by,
            policy: []
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "policy":
                    if (item.value) {
                        if (typeof item.value !== "string") {
                            throw `item value must be of type string but is ${typeof item.value}`
                        }
                        if (!collectionData.policy) {
                            collectionData.policy = [];
                        }
                        for (const uuid of item.value.split(",")) {
                            collectionData.policy.push(uuid);
                        }
                    }
                    break;
            }
        }
        validateCollectionSlug(collectionData.slug, uuid);
        await hook["collection/update"](collectionData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Collection {slug} updated successfully.", { slug: collectionData.slug })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the collection: {error}", { error })
        );
    }
}
