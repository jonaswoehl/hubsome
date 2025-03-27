/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        const { uuid: created_by } = session.getIssuer();
        const navigationData = {
            type: "frontend",
            code: undefined,
            name: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in navigationData === false) {
                continue;
            }
            navigationData[item.attributes.name] = item.value;
        }
        await hook["navigation/create"](navigationData);
        await client.refresh();
    } catch (error) {}
}
