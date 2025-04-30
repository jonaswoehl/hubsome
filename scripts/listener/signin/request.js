/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, setTempValue, hook } = utility;

    /**
     * @typedef {object} SigninState
     * @property {"loading" | "success" | "error"} state
     * @property {string} [error]
     */

    /** @type {SigninState} */
    const signinState = {
        state: null,
        error: null
    }

    try {
        signinState.state = "loading";
        setTempValue("signin_state", signinState);
        await client.refresh();
        const { value: email } = target.find(function (item) {
            return item.attributes.name === "email";
        });
        await hook["session/signin/request"](session.id, "backend", email);
        signinState.state = "success";
        setTempValue("signin_state", signinState);
        await client.refresh();
    } catch (error) {
        signinState.state = "error";
        signinState.error = error;
        setTempValue("signin_state", signinState);
        await client.refresh();
    }
}
