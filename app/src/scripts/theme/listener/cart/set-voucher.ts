import type { Context, ListenerTarget, SessionData } from "@src/types/index.js";

/**
 * enters the voucher of the input `voucher_code` for the cart `option-identifier` of the visitor -
 * `option-remove="true"` takes it out again. a code that can not be redeemed sets the temporary value
 * `voucher_error` (`{ code }`, e.g. `voucher_not_found`, `voucher_expired`); a valid one clears it
 */
export default async function (
    target: ListenerTarget[],
    options: Record<string, any>,
    context: SessionData,
    utility: Context
) {
    const { client, hook, session, setTempValue } = utility;
    const { resource, uuid } = session.getIssuer();
    const cartData = await hook["cart/initialize"](resource, uuid, options.identifier);
    const remove = options.remove === true || options.remove === "true";
    const input = (Array.isArray(target) ? target : [target]).find(item => item?.attributes?.name === "voucher_code");
    const code = remove ? null : typeof input?.value === "string" ? input.value.trim() : "";
    if (!remove && !code) {
        setTempValue("voucher_error", { code: "voucher_not_found" });
        await client.refresh();
        return;
    }
    try {
        await hook["cart/set-voucher"](cartData.uuid, code);
        setTempValue("voucher_error", null);
    } catch (error) {
        setTempValue("voucher_error", { code: typeof error === "string" ? error : "voucher_invalid" });
    }
    await client.refresh();
}
