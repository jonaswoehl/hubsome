import { getResourceByKey } from "@src/scripts/core/cache/core.js";
import type { ResourceIdentifier } from "@src/types/index.js";

export default function (
    resource: ResourceIdentifier,
    key: string,
    value: any,
    clone?: boolean
) {
    return getResourceByKey(resource, key, value, clone);
}
