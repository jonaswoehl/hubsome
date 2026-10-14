import type { MemberTemplate, Resource } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { verify, hash } from "@src/scripts/shared/credential.js";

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
            const result = await verify(password, credential.password);
            if (!result.valid) {
                continue;
            }
            if (result.rehash) {
                // hashed with lower parameters than a new hash gets - replaced now, as this is the
                // only moment the plain password is at hand
                try {
                    await database.shared.data.updateProperty(resource, credential.uuid, "password", await hash(password));
                } catch (error) {
                    console.error(`rehashing the password of ${resource} ${credential.uuid} failed`, error);
                }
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
