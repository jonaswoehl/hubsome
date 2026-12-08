import type {
    Context,
    ListenerTarget,
    SessionCache,
    SessionIssuer
} from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { StatusError } from "@src/scripts/shared/status.js";

export default async function (
    target: ListenerTarget[],
    options: Record<string, any>,
    context: SessionCache,
    utility: Context
) {
    const { session, setTempValue, client } = utility;
    try {
        setTempValue("signin_loading", true);
        setTempValue("signin_error", null);
        await client.refresh();
        const { value: email } =
            target.find(function (item) {
                return item.attributes.name === "email";
            }) ?? {};
        if (typeof email !== "string") {
            throw `typeof email must be string but is ${typeof email}`
        }
        switch (options.method) {
            case "email":
                const { issuer } = await hook["session/signin/request"](
                    session.id,
                    "frontend",
                    email
                );
                setTempValue("signin_success", true);
                setTempValue("signin_issuer", issuer);
                setTempValue("signin_loading", false);
                await client.refresh();
                break;
            case "password":
                const { value: password } =
                    target.find(function (item) {
                        return item.attributes.name === "password";
                    }) ?? {};
                if (typeof password !== "string") {
                    throw `typeof password must be string but is ${typeof password}`
                }
                let issuerData;
                try {
                    issuerData = await hook["session/signin/validate"](
                        email,
                        password,
                        session.id
                    );
                } catch (error) {
                    // the account has a second factor - the theme asks for the code, see `@hubsome/signin/two-factor`
                    if (error instanceof StatusError && error.reason === "two_factor_required") {
                        setTempValue("signin_loading", false);
                        setTempValue("signin_two_factor", { challenge: (error.data as { challenge: string }).challenge });
                        await client.refresh();
                        return;
                    }
                    throw error;
                }
                await hook["session/signin/execute"](
                    session.id,
                    issuerData.uuid,
                    (issuerData._resource_alias ?? issuerData._resource) as SessionIssuer
                );
                client.redirect("index");
                break;
        }
    } catch (error) {
        console.log(error);
        setTempValue("signin_loading", false);
        setTempValue("signin_error", error);
        await client.refresh();
    }
}
