/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, clearTempValue } = utility;
    try {
        clearTempValue("signin_state");
        await client.refresh();
    } catch (error) {}
}
