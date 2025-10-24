import type { ResourceIdentifier } from "@src/types/index.js";
import { get } from "@src/scripts/core/cache/core.js";

export default function<T> (
    resource: ResourceIdentifier,
    locale?: string,
    clone?: boolean
) {
    return get<T>(resource, locale, clone);
}
