import { getResourceByKey } from "@src/scripts/core/cache/core.js";
import type { ResourceIdentifier } from "@src/types/index.js";

export default function<T> (
    resource: ResourceIdentifier,
    key: string,
    value: any,
    clone?: boolean
) {
    return getResourceByKey<T>(resource, key, value, clone);
}
