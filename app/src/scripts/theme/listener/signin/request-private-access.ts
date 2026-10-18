import type {
    Context,
    ListenerTarget,
    SessionCache
} from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";

export default async function (
    target: ListenerTarget[],
    options: Record<string, any>,
    context: SessionCache,
    utility: Context
) {
    const { client, session } = utility;
    const { value: password } =
        target.find(function (item) {
            return item.attributes.name === "password";
        }) ?? {};
    if (typeof password !== "string") {
        throw `password input must be of type string but is ${typeof password}`
    }
    await hook["session/private/validate"](session.id, password);
    client.reload();
}
