import type { APIToken, ResourceUUID, Setting, Token } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";

import { refreshAccessTokenCache, toAccessToken } from "./shared.js";
import { recordEvent } from "../../event/shared.js";

/**
 * creates an access token for an api. the returned `token` is the only time the
 * secret is available in plain text
 */
export default async function (tokenData: {
    api_uuid: ResourceUUID;
    /** what the token is used for, e.g. the client holding it - shown next to its hint */
    name?: string | null;
    expires_at?: Date | null;
}): Promise<{ token: string; data: APIToken }> {
    const apiData = await database.api.data.get(tokenData.api_uuid);
    if (!apiData) {
        throw `can not find api with uuid ${tokenData.api_uuid}`;
    }
    const setting = core.cache.core.get<Setting>("setting");
    const token = shared.token.create(setting.core.security.token.length);
    const uuid = await database.token.data.create({
        resource: "api",
        resource_uuid: tokenData.api_uuid,
        type: "access",
        token,
        name: tokenData.name ?? null,
        ...(tokenData.expires_at ? { expires_at: tokenData.expires_at } : {})
    });
    await refreshAccessTokenCache();
    // recorded on the api the token opens
    await recordEvent({
        resource: "api",
        resource_uuid: tokenData.api_uuid,
        event: "token/create",
        data: {
            token_uuid: uuid,
            type: "access",
            name: tokenData.name ?? null,
            expires_at: tokenData.expires_at ?? null
        }
    });
    const created = core.cache.core.getResourceByKey<Token>("token", "uuid", uuid);
    return { token, data: toAccessToken(created) };
}
