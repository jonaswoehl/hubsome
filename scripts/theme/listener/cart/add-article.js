/** @type {import("@hubsome/types").ListenerFrontend} */
export default async function (target, options, context, utility) {
    try {
        const { client, hook, session } = utility;
        const { resource, uuid } = session.getIssuer();
        const cartData = await hook["cart/initialize"](
            resource,
            uuid,
            options.identifier
        );
        await hook["cart/add-article"](cartData.uuid, options.uuid);
        await client.refresh();
    } catch (error) {
        console.log(error);
        throw error;
    }
}
