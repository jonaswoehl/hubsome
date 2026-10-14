import type { APIToken, ResourceUUID } from "@src/types/index.js";

import { getAccessTokenOfApi, toAccessToken } from "./shared.js";

/**
 * the access tokens an api holds, newest first
 */
export default function (apiUuid: ResourceUUID): APIToken[] {
    return getAccessTokenOfApi(apiUuid).map(toAccessToken);
}
