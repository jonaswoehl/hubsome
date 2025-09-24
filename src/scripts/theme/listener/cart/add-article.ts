import type { Context, ListenerTarget, SessionData } from "@src/types/index.js";

export default async function (
    target: ListenerTarget[],
    options: Record<string, any>,
    context: SessionData,
    utility: Context
) {
    const { client, hook, session } = utility;
    const { resource, uuid } = session.getIssuer();
    const cartData = await hook["cart/initialize"](
        resource,
        uuid,
        options.identifier
    );
    await hook["cart/add-article"](cartData.uuid, options.uuid);
    await client.refresh();
}
