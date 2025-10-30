import type { Context, ListenerTarget } from "@src/types/index.js";

type SigninState = {
    state: "loading" | "success" | "error";
    error?: any;
}

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, setTempValue, hook, getValueFromTarget } = utility;

    const signinState: SigninState = {
        state: "loading"
    };

    try {
        setTempValue("signin_state", signinState);
        await client.refresh();
        const email = getValueFromTarget<string | null>("email", target, "string");
        if (!email) {
            throw "no email provided"
        }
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
