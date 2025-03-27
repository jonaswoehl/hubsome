/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, setTempValue, hook } = utility;
    try {
        setTempValue("signin_loading", true);
        await client.refresh();
        const { value: email } = target.find(function (item) {
            return item.attributes.name === "email";
        });
        await hook["session/signin/request"](session.id, "backend", email);
        setTempValue("signin_success", true);
        setTempValue("signin_loading", false);
        await client.refresh();
    } catch (error) {
        setTempValue("signin_loading", false);
        setTempValue("signin_error", error);
        await client.refresh();
    }
}
