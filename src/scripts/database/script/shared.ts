import type { ExtendableResource, Script, ScriptRaw } from "@types";

import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "cookie",
        code: "cookie"
    },
    {
        resource: "page",
        code: "page"
    }
];

export async function extend(scriptItem: ScriptRaw): Promise<Script> {
    await sharedExtend(scriptItem, "script", extendableResources);
    scriptItem._resource = "script";
    return scriptItem as Script;
}
