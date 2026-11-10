import type { Context, ListenerTarget, SessionCache, SessionIssuer } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { StatusError } from "@src/scripts/shared/status.js";

/**
 * the second step of a signin with a password (`@hubsome/signin/request` with `option-method="password"`): the inputs
 * `challenge` (from the temp value `signin_two_factor`) and `code`, the code of the authenticator app or a recovery
 * code. a wrong code sets `signin_two_factor.error`, a challenge that ran out clears `signin_two_factor` and sets
 * `signin_error` - the password is asked for again then
 */
export default async function (
    target: ListenerTarget[],
    options: Record<string, any>,
    context: SessionCache,
    utility: Context
) {
    const { session, setTempValue, client } = utility;
    const read = (name: string) => {
        const value = target.find(item => item.attributes.name === name)?.value;
        return typeof value === "string" ? value : "";
    };
    const challenge = read("challenge");
    try {
        const issuerData = await hook["session/signin/two-factor"](challenge, read("code"), session.id);
        await hook["session/signin/execute"](
            session.id,
            issuerData.uuid,
            (issuerData._resource_alias ?? issuerData._resource) as SessionIssuer
        );
        setTempValue("signin_two_factor", null);
        client.redirect("index");
    } catch (error) {
        if (error instanceof StatusError && error.reason === "two_factor_invalid") {
            setTempValue("signin_two_factor", { challenge, error: error.message });
        } else {
            setTempValue("signin_two_factor", null);
            setTempValue("signin_error", error instanceof StatusError ? error.message : error);
        }
        await client.refresh();
    }
}
