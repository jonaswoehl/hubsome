import type {
    ExtendableResource,
    Navigation,
    NavigationRaw,
    Section
} from "@types";

import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "section",
        code: "section"
    }
];

export async function extend(
    navigationItem: NavigationRaw
): Promise<Navigation> {
    await sharedExtend(navigationItem, "navigation", extendableResources);
    (navigationItem as Navigation).section?.sort(function (a, b) {
        return (a.position ?? 0) - (b.position ?? 0);
    });
    navigationItem._resource = "navigation";
    return navigationItem as Navigation;
}
