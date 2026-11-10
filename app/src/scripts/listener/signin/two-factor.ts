import type { Context, ListenerTarget, SessionIssuer } from "@src/types/index.js";

import { StatusError } from "@src/scripts/shared/status.js";
import { readText } from "./request.js";

/**
 * the second step of the signin of the backend with a password: the code of the authenticator app or a recovery code
 * for the challenge of `signin/request`. a wrong code stays on the step, a challenge that ran out goes back to the start
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, setTempValue, hook, locale } = utility;
    const challenge = readText(target, "challenge");
    const code = readText(target, "code");
    try {
        const issuer = await hook["session/signin/two-factor"](challenge, code, session.id);
        await hook["session/signin/execute"](session.id, issuer.uuid, "user" as SessionIssuer);
        client.reload();
    } catch (error) {
        const expired = !(error instanceof StatusError) || error.reason !== "two_factor_invalid";
        setTempValue("signin_state", expired
            ? { state: "error", error: { message: locale.translate("The signin expired. Enter your password again.") } }
            : { state: "two_factor", challenge, error: { message: locale.translate("The code does not fit.") } });
        await client.refresh();
    }
}
