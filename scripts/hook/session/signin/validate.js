import { getResourceByKey } from "../../../core/cache/core.js";
import { get } from "../../../core/cache/core.js";
const core = {
    cache: {
        core: {
            get
        }
    }
};

/**
 * requests the signin via email and password
 * @param {string} email
 * @param {string} password
 * @returns {object} the dataset of the requesting issuer
 */
export default function (email, password) {
    const resources =
        core.cache.core.get("resource")?.filter(function (item) {
            return item.template === "member";
        }) ?? [];

    for (const resource of ["advisor", "member", "user", ...resources]) {
        try {
            const issuerData = getResourceByKey(resource, "email", email);
            if (password === issuerData.password) {
                return issuerData;
            }
        } catch (error) {}
    }

    throw "invalid combination of email and password";
}
