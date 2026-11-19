import crypto from "crypto";

import { deriveKey, getActiveKey, getKey } from "./secret.js";

/**
 * encrypts secrets that have to be read back in plain text - smtp passwords, the secrets of payment providers and
 * webhooks, the seeds of authenticator apps. sign-in passwords are hashed instead, see ./credential.ts
 *
 *     v2:<key id>:<iv>:<tag>:<data>   (base64url)
 *
 * aes-256-gcm with a random iv per value, so a value that was changed is refused rather than read wrongly. the key id
 * names the key of the keyring (./secret.ts) the value was encrypted with, and is authenticated along with it
 */

const version = "v2";
const algorithm = "aes-256-gcm";
const pattern = /^v2:([0-9a-f]{16}):[\w-]+:[\w-]+:[\w-]*$/;

export function encrypt(value: string): string {
    const key = getActiveKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(algorithm, deriveKey(key, "encryption"), iv);
    cipher.setAAD(Buffer.from(`${version}:${key.id}`));
    const data = Buffer.concat([cipher.update(value, "utf-8"), cipher.final()]);
    return [
        version,
        key.id,
        iv.toString("base64url"),
        cipher.getAuthTag().toString("base64url"),
        data.toString("base64url")
    ].join(":");
}

export function decrypt(value: string): string {
    const id = getEncryptedKeyId(value);
    if (!id) {
        throw "the value is not encrypted in the current format - run `npm run migrate:secret`";
    }
    const key = getKey(id);
    if (!key) {
        throw `the value is encrypted with the key ${id}, which is not in the keyring`;
    }
    const [, , iv, tag, data] = value.split(":") as [string, string, string, string, string];
    const decipher = crypto.createDecipheriv(algorithm, deriveKey(key, "encryption"), Buffer.from(iv, "base64url"));
    decipher.setAAD(Buffer.from(`${version}:${id}`));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    try {
        return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf-8");
    } catch {
        throw `the value encrypted with the key ${id} was changed and can not be read`;
    }
}

/**
 * decrypts a value that is read along with others, e.g. into the cache - one that can not be read (the former format
 * before `npm run migrate:secret`, a key missing in the keyring) is logged and null, so it does not stop the others
 */
export function decryptOrNull(value: string, label: string): string | null {
    try {
        return decrypt(value);
    } catch (error) {
        console.error(`[secret] can not decrypt ${label}: ${error}`);
        return null;
    }
}

/** the id of the key a value is encrypted with - null if it is no encrypted value (of the current format) */
export function getEncryptedKeyId(value: unknown): string | null {
    return typeof value === "string" ? (pattern.exec(value)?.[1] ?? null) : null;
}

/**
 * the ids of the keys the encrypted values in a text (e.g. a backup as json) need
 */
export function getEncryptedKeyIdAll(text: string): string[] {
    return [...new Set([...text.matchAll(/"v2:([0-9a-f]{16}):[\w-]+:[\w-]+:[\w-]*"/g)].map(item => item[1] as string))];
}
