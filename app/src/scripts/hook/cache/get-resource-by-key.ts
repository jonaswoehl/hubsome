import { getResourceByKey } from "@src/scripts/core/cache/core.js";
import type { ResourceIdentifier } from "@src/types/index.js";
import { getEnforcedItems, getEnforcement } from "@src/scripts/member-access/enforce.js";
import { StatusError } from "@src/scripts/shared/status.js";

export default function<T> (
    resource: ResourceIdentifier,
    key: string,
    value: any,
    clone?: boolean
) {
    const item = getResourceByKey<T>(resource, key, value, clone);
    // a listener under the member access rules finds only what its member may read - see scripts/member-access/enforce.ts
    if (getEnforcement()) {
        const readable = getEnforcedItems(resource, [item]);
        if (!readable || readable.length === 0) {
            throw new StatusError(404, "not_found", `${resource} not found`);
        }
        return readable.at(0) as T;
    }
    return item;
}
