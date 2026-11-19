import type { Global, GlobalRaw } from "@types";

import { decryptOrNull } from "@src/scripts/shared/password.js";

export async function extend(globalItem: GlobalRaw): Promise<Global> {
    if (globalItem.encrypt && globalItem.value) {
        globalItem.value = decryptOrNull(globalItem.value, `the value of the global ${globalItem.code}`) ?? "";
    }
    globalItem._resource = "global";
    return globalItem as Global;
}

/** shown unless encrypted - an encrypted value never leaves the server, see `ResourceVisibility` */
export function isVisible(item: Record<string, unknown>): boolean {
    return !item.encrypt;
}
