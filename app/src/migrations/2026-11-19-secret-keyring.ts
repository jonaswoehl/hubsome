import type { Migration } from "@src/types/index.js";

import crypto from "crypto";

import { convertEncrypted } from "@src/scripts/database/setup/encrypted.js";
import { encrypt, getEncryptedKeyId } from "@src/scripts/shared/password.js";
import { getActiveKey } from "@src/scripts/shared/secret.js";

/** the former key: the first 32 characters of a text that was the same in every instance */
const legacyKey = Buffer.from("Lorem ipsum dolor sit amet, cons");

function decryptLegacy(value: string): string {
    const [iv, data] = value.split(":");
    if (!iv || !data || !/^[0-9a-f]{32}$/.test(iv) || !/^[0-9a-f]+$/.test(data)) {
        throw "the value is neither in the former nor in the current format";
    }
    const decipher = crypto.createDecipheriv("aes-256-cbc", legacyKey, Buffer.from(iv, "hex"));
    return Buffer.concat([decipher.update(Buffer.from(data, "hex")), decipher.final()]).toString("utf-8");
}

/**
 * moves an instance from before the keyring to it:
 *
 * - the values encrypted with the former key, which was the same for every instance, are encrypted with the key of
 *   the instance - and the secrets of the webhooks and the linkage tokens of the other instance, stored as they
 *   were, are encrypted for the first time
 * - the session secret leaves the settings, it is derived from the key now
 *
 * a value encrypted with the keyring already is left as it is. the values change in one transaction: a value in
 * neither format changes nothing. the instance is restarted afterwards, its sessions start anew
 */
export default {
    id: "2026-11-19-secret-keyring",
    description: "the secrets are encrypted with the key of the instance instead of the former key of every instance",
    mode: "manual",
    async run(client) {
        const { id, source } = getActiveKey();
        console.log(`encrypting with the key ${id} (${source === "environment" ? "APP_SECRET" : "content/secret"})`);
        const changed = await convertEncrypted(function (value, location) {
            if (getEncryptedKeyId(value)) {
                return value;
            }
            try {
                // stored as they were: the secrets of the webhooks and the tokens of the other instance of a linkage
                return encrypt(location === "webhook.secret" || location === "setting.linkage.server" ? value : decryptLegacy(value));
            } catch (error) {
                throw `can not migrate a value of ${location}: ${error}`;
            }
        });
        await client.query(
            "UPDATE setting SET data = data #- '{session,general,secret}' WHERE kind = $1 AND type = $2",
            ["core", "security"]
        );
        console.log(`migrated ${changed} row(s) - restart the instance, its sessions start anew`);
    }
} satisfies Migration;
