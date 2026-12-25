import type { APIToken, ResourceIdentifier, ResourceUUID, Setting, Token } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";

import { refreshAccessTokenCache, toAccessToken } from "./shared.js";
import { recordEvent } from "../../event/shared.js";

/**
 * creates an access token - for an api (an api key, `api_uuid`) or for a member (a member token, `resource` and
 * `resource_uuid` of `member` or of a custom resource on the member template, e.g. the app on a device). the
 * returned `token` is the only time the secret is available in plain text. an api key starts with `hubsome_`
 */
export default async function (tokenData: {
    /** the api the token opens - the same as `resource: "api"` with `resource_uuid` */
    api_uuid?: ResourceUUID;
    resource?: ResourceIdentifier;
    resource_uuid?: ResourceUUID;
    /** what the token is used for, e.g. the client or the device holding it - shown next to its hint */
    name?: string | null;
    expires_at?: Date | null;
    config?: Record<string, any> | null;
}): Promise<{ token: string; data: APIToken }> {
    const resource = tokenData.api_uuid ? "api" : tokenData.resource;
    const resourceUuid = tokenData.api_uuid ?? tokenData.resource_uuid;
    if (!resource || !resourceUuid) {
        throw "an access token needs an api or a member";
    }
    if (resource === "api") {
        if (!(await database.api.data.get(resourceUuid))) {
            throw `can not find api with uuid ${resourceUuid}`;
        }
    } else if (isMemberTemplate(resource)) {
        const holder = (core.cache.core.get(resource as string) as unknown as { uuid: string }[] | null)?.find(item => item.uuid === resourceUuid);
        if (!holder) {
            throw `can not find ${resource} with uuid ${resourceUuid}`;
        }
    } else {
        throw `an access token can not belong to a ${resource}`;
    }
    const setting = core.cache.core.get<Setting>("setting");
    // an api key carries the prefix of hubsome, a member token stays as it was - an app may expect its form
    const token = resource === "api"
        ? shared.token.createApiKey(setting.core.security.token.length)
        : shared.token.create(setting.core.security.token.length);
    const uuid = await database.token.data.create({
        resource,
        resource_uuid: resourceUuid,
        type: "access",
        token,
        name: tokenData.name ?? null,
        ...(tokenData.config ? { config: tokenData.config } : {}),
        ...(tokenData.expires_at ? { expires_at: tokenData.expires_at } : {})
    });
    await refreshAccessTokenCache();
    // recorded on what the token opens - the api, or the member
    await recordEvent({
        resource,
        resource_uuid: resourceUuid,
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
