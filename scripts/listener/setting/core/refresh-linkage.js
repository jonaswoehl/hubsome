/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        await hook["linkage/refresh"]();
        await client.refresh();
    } catch (error) {}
}
