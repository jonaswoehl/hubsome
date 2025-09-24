import type {
    HelperOptions,
    Resource,
    ResourceIdentifier,
    SharedTemplate
} from "@types";

import { getResourceByKey } from "@src/scripts/core/cache/core.js";

/**
 *
 * @param {object | string} resourceData
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns
 */
export default function (
    resourceData: SharedTemplate | string,
    options: HelperOptions
): string | string[] | null {
    const identifierMap: Record<ResourceIdentifier, string | string[]> = {
        article: "name",
        business: "name",
        country: "name",
        file: "name",
        gender: "name",
        member: ["first_name", "last_name"]
    };

    const resource =
        typeof resourceData === "object"
            ? resourceData._resource
            : resourceData;
    if (resource in identifierMap) {
        return identifierMap[resource] ?? null;
    }

    const resources = getResourceByKey<Resource>(
        "resource",
        "code",
        resourceData
    );
    return resources.identifier ?? null;
}
