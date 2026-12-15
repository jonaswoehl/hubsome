/**
 * the encryption of secrets that have to be read back (see shared/password.ts): the round trip, values that were
 * changed or encrypted with a key that is gone, and the key id a value names.
 * run with `npm test` after a build (`node --test` on the compiled files). the keyring lives in a temporary directory
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";

import * as config from "../config.js";
import { decrypt, decryptOrNull, encrypt, getEncryptedKeyId, getEncryptedKeyIdAll } from "../scripts/shared/password.js";
import { getActiveKey, rotateKey } from "../scripts/shared/secret.js";

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "hubsome-password-test-"));

before(() => {
    config.app.secret.path_absolute = directory;
    config.secret.active = null;
    config.secret.previous = [];
});

after(() => fs.rmSync(directory, { recursive: true, force: true }));

/** the value with one character of a part (1 key id, 2 iv, 3 tag, 4 data) changed */
function tamper(value: string, part: number): string {
    const parts = value.split(":");
    const text = parts[part]!;
    const replacement = part === 1 ? (text[0] === "0" ? "1" : "0") : text[0] === "A" ? "B" : "A";
    parts[part] = replacement + text.slice(1);
    return parts.join(":");
}

describe("encryption of secrets", function () {
    it("reads back what it encrypted", function () {
        for (const value of ["smtp-password", "", "ünïcödé ✓ 🔑", "a:b:c", "x".repeat(10000)]) {
            assert.equal(decrypt(encrypt(value)), value);
        }
    });

    it("writes the format v2:<key id>:<iv>:<tag>:<data> with the active key", function () {
        const value = encrypt("secret");
        assert.match(value, /^v2:[0-9a-f]{16}:[\w-]+:[\w-]+:[\w-]*$/);
        assert.equal(getEncryptedKeyId(value), getActiveKey().id);
        assert.ok(!value.includes("secret"));
    });

    it("encrypts the same value differently every time", function () {
        const first = encrypt("same");
        const second = encrypt("same");
        assert.notEqual(first, second);
        assert.notEqual(first.split(":")[2], second.split(":")[2]);
    });

    it("refuses a value whose iv, tag or data was changed", function () {
        const value = encrypt("do not touch");
        for (const part of [2, 3, 4]) {
            assert.throws(() => decrypt(tamper(value, part)), (error: unknown) => String(error).includes("was changed"), String(part));
        }
    });

    it("refuses a value moved to another key id", function () {
        const value = encrypt("moved");
        const former = getEncryptedKeyId(value)!;
        rotateKey();
        const other = getActiveKey().id;
        assert.notEqual(other, former);
        // the key id is authenticated along with the value, so naming another known key does not read it
        assert.throws(() => decrypt(value.replace(former, other)));
    });

    it("refuses a value of a key that is not in the keyring", function () {
        const value = encrypt("lost");
        assert.throws(() => decrypt(tamper(value, 1)), (error: unknown) => String(error).includes("not in the keyring"));
    });

    it("refuses a value of the former format", function () {
        for (const value of ["plain text", "v1:abc:def", "v2:nothex0000000000:a:b:c", ""]) {
            assert.throws(() => decrypt(value), (error: unknown) => String(error).includes("migrate:secret"), value);
        }
    });

    it("reads values encrypted before a rotation", function () {
        const before = encrypt("before the rotation");
        const formerId = getEncryptedKeyId(before);
        const key = rotateKey();
        const afterwards = encrypt("after the rotation");
        assert.equal(getEncryptedKeyId(afterwards), key.id);
        assert.notEqual(formerId, key.id);
        assert.equal(decrypt(before), "before the rotation");
        assert.equal(decrypt(afterwards), "after the rotation");
    });
});

describe("decryptOrNull", function () {
    it("reads a value as decrypt does", function () {
        assert.equal(decryptOrNull(encrypt("value"), "test"), "value");
    });

    it("is null and logs for a value that can not be read", function (context) {
        const error = context.mock.method(console, "error", () => {});
        const value = encrypt("value");
        assert.equal(decryptOrNull(tamper(value, 4), "changed data"), null);
        assert.equal(decryptOrNull(tamper(value, 3), "changed tag"), null);
        assert.equal(decryptOrNull(tamper(value, 1), "unknown key"), null);
        assert.equal(decryptOrNull("plain text", "former format"), null);
        assert.equal(error.mock.callCount(), 4);
        assert.ok(String(error.mock.calls[0]!.arguments[0]).includes("changed data"));
    });
});

describe("key id of an encrypted value", function () {
    it("names the key a value is encrypted with", function () {
        assert.equal(getEncryptedKeyId("v2:0123456789abcdef:aXY:dGFn:ZGF0YQ"), "0123456789abcdef");
        assert.equal(getEncryptedKeyId("v2:0123456789abcdef:aXY:dGFn:"), "0123456789abcdef");
    });

    it("is null for anything else", function () {
        for (const value of [
            null,
            undefined,
            42,
            {},
            "",
            "plain text",
            "v1:0123456789abcdef:aXY:dGFn:ZGF0YQ",
            "v2:0123456789ABCDEF:aXY:dGFn:ZGF0YQ",
            "v2:0123456789abcde:aXY:dGFn:ZGF0YQ",
            "v2:0123456789abcdef:aXY:dGFn",
            "v2:0123456789abcdef:a+Y:dGFn:ZGF0YQ",
            "x v2:0123456789abcdef:aXY:dGFn:ZGF0YQ"
        ]) {
            assert.equal(getEncryptedKeyId(value), null, String(value));
        }
    });

    it("lists the keys the values of a text need, each once", function () {
        const a = "v2:0123456789abcdef:aXY:dGFn:ZGF0YQ";
        const b = "v2:fedcba9876543210:aXY:dGFn:ZGF0YQ";
        const text = JSON.stringify({ one: a, two: b, three: a, plain: "v2:nothing", nested: [{ value: b }] });
        assert.deepEqual(getEncryptedKeyIdAll(text).sort(), ["0123456789abcdef", "fedcba9876543210"]);
        assert.deepEqual(getEncryptedKeyIdAll("{}"), []);
    });
});
