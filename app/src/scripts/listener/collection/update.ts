import type { CollectionUpdate, Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const collectionData: CollectionUpdate = {
            uuid,
            slug: getValueFromTarget("slug", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            active: getValueFromTarget("active", target, "boolean"),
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
        await hook["collection/update"](collectionData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Collection ${collectionData.slug} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der Collection: ${error}`
        );
    }
}
