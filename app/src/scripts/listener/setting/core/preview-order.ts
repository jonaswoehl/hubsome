import type { Context, ListenerTarget, ReferenceKind } from "@src/types/index.js";

import { getReferencePreview } from "@src/scripts/database/setting/core/reference.js";
import { toStatus } from "@src/scripts/shared/status.js";
import { getTargetValues } from "../../shared.js";
import { readReferenceInput } from "./shared.js";

/**
 * the preview of the order numbers (or with `option-kind="invoice"` of the invoice numbers) in the shop settings,
 * while the pattern, the next number, the digits or the reset are changed - nothing is saved. sets the temporary value
 * `order_number_preview` or `invoice_number_preview` (`{ number, reset }` or `{ error }`) and refreshes the preview only
 */
export default async function (target: ListenerTarget[], options: { kind?: string }, utility: Context) {
    const { client, setTempValue } = utility;
    const kind: ReferenceKind = options?.kind === "invoice" ? "invoice" : "order";
    const value = getTargetValues(target);
    try {
        const preview = await getReferencePreview(readReferenceInput(value, kind), undefined, undefined, kind);
        const [year, month, day] = preview.reset?.from.split("-") ?? [];
        setTempValue(`${kind}_number_preview`, {
            number: preview.number,
            reset: preview.reset ? { number: preview.reset.number, from: `${day}.${month}.${year}` } : null,
            error: null
        });
    } catch (error) {
        setTempValue(`${kind}_number_preview`, { number: null, reset: null, error: toStatus(error).message });
    }
    await client.refresh(`#${kind}-number-preview`);
}
