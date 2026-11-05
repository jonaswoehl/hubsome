import type { Global, GlobalRaw } from "@types";

import { decrypt } from "@src/scripts/shared/password.js";

export async function extend(globalItem: GlobalRaw): Promise<Global> {
    if (globalItem.encrypt && globalItem.value) {
        try {
            globalItem.value = decrypt(globalItem.value);
        } catch (error) {
            console.error(`the encrypted value of the global ${globalItem.code} can not be decrypted`, error);
            globalItem.value = "";
        }
    }
    globalItem._resource = "global";
    return globalItem as Global;
}

/** shown unless encrypted - an encrypted value never leaves the server, see `ResourceVisibility` */
export function isVisible(item: Record<string, unknown>): boolean {
    return !item.encrypt;
}
