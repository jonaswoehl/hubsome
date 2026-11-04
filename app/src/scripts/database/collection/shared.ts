import type { Collection, CollectionRaw, ExtendableResource } from "@types";

import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "policy",
        code: "policy"
    }
];

export async function extend(
    collectionItem: CollectionRaw
): Promise<Collection> {
    await sharedExtend(collectionItem, "collection", extendableResources);
    collectionItem._resource = "collection";
    return collectionItem as Collection;
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;
