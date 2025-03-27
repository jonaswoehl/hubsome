import { getResourceByKey } from "../core/cache/core.js";

/**
 *
 * @param {object | string} resourceData
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns
 */
export default function (resourceData, options) {
    const identifierMap = {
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
        return identifierMap[resource];
    }

    const resources = getResourceByKey("resource", "code", resourceData);
    return resources.identifier;
}
