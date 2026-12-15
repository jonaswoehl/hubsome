/**
 * the sign-in passwords (see shared/credential.ts): hashed with scrypt, compared, and marked for a new hash when they
 * were hashed with lower parameters.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";

import { hash, verify } from "../scripts/shared/credential.js";

/** a stored hash as the module writes it, with parameters of its own */
function hashWith(password: string, N: number, r: number, p: number, keyLength = 64): string {
    const salt = crypto.randomBytes(16);
    const key = crypto.scryptSync(password, salt, keyLength, { N, r, p, maxmem: 128 * N * r * 2 });
    return ["scrypt", N, r, p, salt.toString("base64"), key.toString("base64")].join("$");
}

describe("credential", function () {
    it("hashes a password as scrypt$N$r$p$salt$hash", async function () {
        const stored = await hash("hunter2-hunter2");
        const [scheme, N, r, p, salt, key] = stored.split("$");
        assert.equal(scheme, "scrypt");
        assert.equal(Number(N), 2 ** 15);
        assert.equal(Number(r), 8);
        assert.equal(Number(p), 1);
        assert.equal(Buffer.from(salt!, "base64").length, 16);
        assert.equal(Buffer.from(key!, "base64").length, 64);
        assert.ok(!stored.includes("hunter2"));
    });

    it("hashes the same password differently every time", async function () {
        const first = await hash("same password");
        const second = await hash("same password");
        assert.notEqual(first, second);
        assert.equal((await verify("same password", first)).valid, true);
        assert.equal((await verify("same password", second)).valid, true);
    });

    it("takes the right password", async function () {
        const stored = await hash("correct password");
        assert.deepEqual(await verify("correct password", stored), { valid: true, rehash: false });
    });

    it("refuses a wrong password", async function () {
        const stored = await hash("correct password");
        for (const password of ["wrong password", "Correct password", "correct password ", "", "correct passwor"]) {
            assert.deepEqual(await verify(password, stored), { valid: false, rehash: false }, password);
        }
    });

    it("takes a password in another unicode normalization", async function () {
        const composed = "café";
        const decomposed = "café";
        const stored = await hash(composed);
        assert.equal((await verify(decomposed, stored)).valid, true);
    });

    it("refuses without a stored hash or with one of another scheme", async function () {
        for (const stored of [null, undefined, "", "password", "bcrypt$10$abc", "$2b$10$abcdefghijklmnopqrstuv"]) {
            assert.deepEqual(await verify("password", stored), { valid: false, rehash: false }, String(stored));
        }
    });

    it("refuses a stored hash whose parts are missing or no numbers", async function () {
        for (const stored of ["scrypt", "scrypt$32768$8$1", "scrypt$32768$8$1$c2FsdA==", "scrypt$x$8$1$c2FsdA==$a2V5", "scrypt$32768$8.5$1$c2FsdA==$a2V5"]) {
            assert.deepEqual(await verify("password", stored), { valid: false, rehash: false }, stored);
        }
    });

    it("asks for a new hash of a right password hashed with lower parameters", async function () {
        const stored = hashWith("old password", 2 ** 14, 8, 1);
        assert.deepEqual(await verify("old password", stored), { valid: true, rehash: true });
        assert.deepEqual(await verify("wrong password", stored), { valid: false, rehash: false });
        assert.deepEqual(await verify("old password", hashWith("old password", 2 ** 15, 4, 1)), { valid: true, rehash: true });
    });

    it("asks for no new hash of a password hashed with higher parameters", async function () {
        assert.deepEqual(await verify("strong", hashWith("strong", 2 ** 15, 8, 2)), { valid: true, rehash: false });
    });

    it("refuses any password for a stored hash whose hash part is empty", async function () {
        // "====" is no empty string, but decodes to no bytes - scrypt then derives 0 bytes, which equal the 0 bytes stored
        assert.deepEqual(await verify("anything", "scrypt$16384$8$1$c2FsdA==$===="), { valid: false, rehash: false });
    });

    it("refuses a stored hash with invalid scrypt parameters instead of failing", async function () {
        // N must be a power of two - a key of full length, so the call reaches scrypt
        const key = Buffer.alloc(64, 1).toString("base64");
        assert.deepEqual(await verify("password", `scrypt$3$8$1$c2FsdA==$${key}`), { valid: false, rehash: false });
    });

    it("refuses a stored hash whose key is too short to be one of this module", async function () {
        assert.deepEqual(await verify("password", "scrypt$16384$8$1$c2FsdA==$a2V5"), { valid: false, rehash: false });
    });
});
