import type { ResourceIdentifier, ResourceUUID, Subscription } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/** 
 * the subscriptions of a subscriber (e.g. a member), newest first - optionally of one article 
 */
export default function (resource: ResourceIdentifier, resourceUuid: ResourceUUID, articleUuid?: ResourceUUID | null): Subscription[] {
    return (core.cache.core.get<Subscription>("subscription") ?? [])
        .filter(item => item.resource === resource && item.resource_uuid === resourceUuid && (!articleUuid || item.article_uuid === articleUuid))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}
