import type { HelperScope } from "@types";
import type { HelperOptions, Policy, ResourceBase } from "@types";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

export const scope: HelperScope = "shared";

/**
 * whether the visitor passes the policies of an item - or one policy, named as `"policy:<uuid or code>"` (e.g. by
 * the card "members only" of the editor). a policy that does not exist lets nobody pass, an inactive one everybody,
 * as it does for an item it guards
 */
export default function (item: ResourceBase | string, options: HelperOptions): boolean {
    const resourceData =
        options.data.root.session.issuer[options.data.engine.identifier];
    const { resource } = resourceData;
    if (typeof item === "string") {
        const key = item.startsWith("policy:") ? item.slice("policy:".length) : null;
        const policy = key
            ? core.cache.core.get<Policy>("policy")?.find(entry => entry.uuid === key || entry.code === key)
            : undefined;
        if (!policy) {
            return false;
        }
        // the whole item of the visitor - a policy grants by business and membership as well, which the issuer lacks
        const requester = resource && resource !== "guest"
            ? (core.cache.core.get(resource as string) as unknown as Record<string, unknown>[] | null)?.find(entry => entry.uuid === resourceData.uuid)
            : undefined;
        return hook["policy/verify"]({ policy: [policy] } as unknown as ResourceBase, (requester ?? resourceData) as never, resource);
    }
    const passes = hook["policy/verify"](item, resourceData, resource);
    return passes;
}
