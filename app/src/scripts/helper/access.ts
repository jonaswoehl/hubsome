import type { HelperScope } from "@types";
import type { HelperOptions, ResourceBase } from "@types";

import hook from "@src/scripts/hook/index.js";

export const scope: HelperScope = "shared";

export default function (item: ResourceBase, options: HelperOptions): boolean {
    const resourceData =
        options.data.root.session.issuer[options.data.engine.identifier];
    const { resource } = resourceData;
    const passes = hook["policy/verify"](item, resourceData, resource);
    return passes;
}
