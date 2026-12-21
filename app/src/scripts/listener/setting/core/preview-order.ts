import type { Context, ListenerTarget } from "@src/types/index.js";

import { getReferencePreview } from "@src/scripts/database/setting/core/order.js";
import { toStatus } from "@src/scripts/shared/status.js";

/**
 * the preview of the order numbers in the card orders of the shop settings, while the pattern, the next number, the
 * digits or the reset are changed - nothing is saved. sets the temporary value `order_number_preview`
 * (`{ number, reset }` or `{ error }`) and refreshes the preview only
 */
export default async function (target: ListenerTarget[], options: Record<string, never>, utility: Context) {
    const { client, setTempValue } = utility;
    const value: Record<string, unknown> = {};
    for (const item of Array.isArray(target) ? target : []) {
        if (item.attributes.name) {
            value[item.attributes.name] = item.value;
        }
    }
    try {
        const preview = await getReferencePreview({
            pattern: typeof value.order_pattern === "string" ? value.order_pattern.trim() : "",
            next: Number(value.order_next),
            digits: Number(value.order_digits),
            reset: typeof value.order_reset === "string" ? value.order_reset : "never"
        });
        const [year, month, day] = preview.reset?.from.split("-") ?? [];
        setTempValue("order_number_preview", {
            number: preview.number,
            reset: preview.reset ? { number: preview.reset.number, from: `${day}.${month}.${year}` } : null,
            error: null
        });
    } catch (error) {
        setTempValue("order_number_preview", { number: null, reset: null, error: toStatus(error).message });
    }
    await client.refresh("#order-number-preview");
}
