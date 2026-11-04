import type { ResourceIdentifier } from "@src/types/index.js";
import { get } from "@src/scripts/core/cache/core.js";
import { getEnforcedItems } from "@src/scripts/member-access/enforce.js";

export default function<T> (
    resource: ResourceIdentifier,
    locale?: string,
    clone?: boolean
) {
    // a listener under the member access rules reads what its member may read - see scripts/member-access/enforce.ts
    return getEnforcedItems(resource, get<T>(resource, locale, clone));
}
