import type { Template } from "@src/types/index.js";

import { StatusError } from "@src/scripts/shared/status.js";

/**
 * what hubsome finds a default template by - e.g. the invoice by `view`, `document` and `invoice`, the emails by their
 * code. a default template keeps them, otherwise hubsome falls back to the file of the default or does not find it at
 * all (signin, signup, password_reset)
 */
export const lockedKeys = ["type", "kind", "code"] as const;

export type LockedKey = typeof lockedKeys[number];

/**
 * the keys of a default template an update changes but must not - empty for a template that is no default
 */
export function getLockedChange(
    current: Pick<Template, "default" | LockedKey>,
    update: Partial<Pick<Template, LockedKey>>
): LockedKey[] {
    if (!current.default) {
        return [];
    }
    return lockedKeys.filter(key => update[key] !== current[key]);
}

/**
 * refuses an update that changes what hubsome finds a default template by, see `getLockedChange`
 */
export function assertUnlocked(
    current: Pick<Template, "default" | LockedKey>,
    update: Partial<Pick<Template, LockedKey>>
): void {
    const locked = getLockedChange(current, update);
    if (locked.length > 0) {
        throw new StatusError(
            422,
            "template_default_locked",
            `the default template ${current.code} keeps its ${locked.join(", ")} - hubsome finds it by them`,
            { locked }
        );
    }
}
