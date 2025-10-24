import type { Resource, ResourceRaw } from "@types";

export const templateValid: Resource["template"][] = [
    "member",
    "page",
    "shared"
];

export function extend(resourceItem: ResourceRaw): Resource {
    resourceItem._resource = "resource";
    return resourceItem as Resource;
}
