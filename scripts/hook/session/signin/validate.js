import { encrypt, decrypt } from "../../../shared/password.js";
import { getResourceByKey } from "../../../core/cache/core.js";
import { get } from "../../../core/cache/core.js";
const core = {
    cache: {
        core: {
            get
        }
    }
}

export default function(email, password) {
    const resources = core.cache.core.get("resource")?.filter(function(item) {
        return item.template === "member"
    }) ?? [];
    
    for (const resource of ["advisor", "member", "user", ...resources]) {
        const issuerData = getResourceByKey(resource, "email", email);
        if (password === issuerData.password) {
            return issuerData
        }
    }

    throw "invalid combination of email and password"
}