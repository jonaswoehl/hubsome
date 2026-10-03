import type { MemberTemplate, Resource } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { decrypt } from "@src/scripts/shared/password.js";

/**
 * requests the signin via email and password
 * @returns the dataset of the requesting issuer
 */
export default async function (email: string, password: string): Promise<MemberTemplate> {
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
            // the credential is read from the database as it is not part of the cache
            const credential = await database.member.data.getCredential(
                email,
                resource
            );
            if (!credential?.password) {
                continue;
            }
            if (password !== decrypt(credential.password)) {
                continue;
            }
            const issuerData = core.cache.core.getResourceByKey<MemberTemplate>(
                resource,
                "uuid",
                credential.uuid
            );
            if (!issuerData.active) {
                throw "resource is inactive";
            }
            return issuerData;
        } catch (error) {}
    }

    throw "invalid combination of email and password";
}
