import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID, Token } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

type ListenerOptions = {
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    type: Token["type"]
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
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
            type
        });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Token {token} created successfully.", { token: tokenCreated.token })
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
