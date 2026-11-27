import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID, Token } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

type ListenerOptions = {
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    type: Token["type"];
    /** the element that is re-rendered (e.g. "#preview-tokens") - without it, the whole view */
    refresh?: string;
}

/**
 * the name and the expiry date of the new token - from the inputs `preview_token_name` and `preview_token_expires_at`
 * (partials/preview-token.hbs), both optional
 */
function readTokenForm(target: ListenerTarget[], utility: Context): { name: string | null; expires_at?: Date } {
    const { getValueFromTarget } = utility;
    const name = getValueFromTarget<string | null>("preview_token_name", target, "string")?.trim() || null;
    const expiresAtValue = getValueFromTarget<string | null>("preview_token_expires_at", target, "string")?.trim();
    if (!expiresAtValue) {
        return { name };
    }
    const expiresAt = new Date(expiresAtValue);
    if (Number.isNaN(expiresAt.getTime())) {
        throw "the expiry date is not a date";
    }
    if (expiresAt.getTime() <= Date.now()) {
        throw "the expiry date has to be in the future";
    }
    return { name, expires_at: expiresAt };
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        const { resource, resource_uuid, type } = options;
        // a hashed type is created by a hook of its own, which hands the token out in plain text -
        // an access token in the view of its api, a generic one by the extension it belongs to
        if (database.token.data.isHashedType(type)) {
            throw `a token of type ${type} can not be created here`;
        }
        const tokenCreated = await hook["token/create"]({
            resource,
            resource_uuid,
            type,
            ...readTokenForm(Array.isArray(target) ? target : [], utility)
        });
        await client.refresh(options.refresh);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Token {token} created successfully.", { token: tokenCreated.name ?? tokenCreated.token })
        );
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the token: {error}", { error })
        );
    }
}
