/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, clearTempValue } = utility;
    try {
        clearTempValue("signin_loading");
        clearTempValue("signin_success");
        clearTempValue("signin_error");
        await client.refresh();
    } catch (error) {}
}
