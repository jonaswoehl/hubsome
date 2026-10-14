import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import { type GenericToken, getGenericTokenOfScope, toGenericToken } from "./shared.js";

/**
 * the generic tokens of a scope a resource holds, newest first - without their hashes
 */
export default function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    scope: string
): GenericToken[] {
    return getGenericTokenOfScope(scope)
        .filter(item => item.resource === resource && item.resource_uuid === resourceUuid)
        .sort((first, second) => new Date(second.created_at).getTime() - new Date(first.created_at).getTime())
        .map(toGenericToken);
}
