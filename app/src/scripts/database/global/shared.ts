import type { Global, GlobalRaw } from "@types";

import { decrypt } from "@src/scripts/shared/password.js";

export async function extend(globalItem: GlobalRaw): Promise<Global> {
    if (globalItem.encrypt) {
        globalItem.value = decrypt(globalItem.value);
    }
    globalItem._resource = "global";
    return globalItem as Global;
}
