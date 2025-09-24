import type { ResourceIdentifier } from "@src/types/index.js";
import { get } from "@src/scripts/core/cache/core.js";

export default function (
    resource: ResourceIdentifier,
    locale: string,
    clone?: boolean
) {
    return get(resource, locale, clone);
}
