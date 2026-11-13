import type {
    Context,
    ListenerTarget,
    SessionCache
} from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { StatusError } from "@src/scripts/shared/status.js";

/**
 * the password of private mode, from the input `password`. the right one reloads the page, a wrong one sets the temp
 * value `private_access_error` (a translated message) and refreshes the page
 */
export default async function (
    target: ListenerTarget[],
    options: Record<string, any>,
    context: SessionCache,
    utility: Context
) {
    const { client, session, locale, setTempValue, clearTempValue } = utility;
    const { value: password } =
        target.find(function (item) {
            return item.attributes.name === "password";
        }) ?? {};
    try {
        await hook["session/private/validate"](session.id, typeof password === "string" ? password : "");
        clearTempValue("private_access_error");
        client.reload();
    } catch (error) {
        if (!(error instanceof StatusError && error.reason === "private_password_invalid")) {
            console.log(error);
        }
        setTempValue(
            "private_access_error",
            locale.translate(
                error instanceof StatusError && error.reason === "private_password_invalid"
                    ? error.message
                    : "The access could not be granted."
            )
        );
        await client.refresh();
    }
}
