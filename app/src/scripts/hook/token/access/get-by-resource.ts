import type { APIToken, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import { getAccessToken, toAccessToken } from "./shared.js";

/**
 * the access tokens of an api (its keys) or of a member (its signed-in devices), newest first
 */
export default function (resourceUuid: ResourceUUID, resource: ResourceIdentifier = "api"): APIToken[] {
    return getAccessToken(resource, resourceUuid).map(toAccessToken);
}
