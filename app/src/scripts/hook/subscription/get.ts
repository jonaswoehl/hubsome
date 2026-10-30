import type { ResourceUUID, Subscription } from "@src/types/index.js";

import { getSubscription } from "./shared.js";

export default function (subscriptionUuid: ResourceUUID): Subscription | null {
    return getSubscription(subscriptionUuid);
}
