import { decrypt } from "../../shared/password.js";

/**
 *
 * @param {import("@hubsome/types").Global} globalItem
 * @returns {Promise<import("@hubsome/types").Global>}
 */
async function extend(globalItem) {
    try {
        if (globalItem.encrypt) {
            globalItem.value = decrypt(globalItem.value);
        }
        globalItem._resource = "global";
        return globalItem;
    } catch (error) {
        throw error;
    }
}

export { extend };
