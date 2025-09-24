import type { MemberTemplate, Resource } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/**
 * requests the signin via email and password
 * @returns the dataset of the requesting issuer
 */
export default function (email: string, password: string): MemberTemplate {
    const resources =
        core.cache.core.get<Resource>("resource")?.filter(function (item) {
            return item.template === "member";
        }) ?? [];

    for (const resource of [
        "member",
        "user",
        ...resources.map((item) => item.code)
    ]) {
        try {
            const issuerData = core.cache.core.getResourceByKey<MemberTemplate>(
                resource,
                "email",
                email
            );
            if (password === issuerData.password) {
                return issuerData;
            }
        } catch (error) {}
    }

    throw "invalid combination of email and password";
}
