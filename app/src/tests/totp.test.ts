/**
 * the codes of authenticator apps (see shared/totp.ts): the test vectors of RFC 6238 and RFC 4226, the window of steps
 * a code is taken in, base32 of RFC 4648 and the otpauth address of the QR code.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";

import { createSecret, decodeBase32, encodeBase32, findStep, getCode, getStep, getUri } from "../scripts/shared/totp.js";

/** the SHA-1 secret of the RFC test vectors, "12345678901234567890", in base32 */
const secret = encodeBase32(Buffer.from("12345678901234567890", "ascii"));

describe("totp", function () {
    it("encodes the secret of the RFC test vectors", function () {
        assert.equal(secret, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    });

    it("gives the codes of RFC 6238 (the last 6 of its 8 digits)", function () {
        const vector: [number, string][] = [
            [59, "287082"],
            [1111111109, "081804"],
            [1111111111, "050471"],
            [1234567890, "005924"],
            [2000000000, "279037"],
            [20000000000, "353130"]
        ];
        for (const [seconds, code] of vector) {
            assert.equal(getCode(secret, getStep(seconds * 1000)), code, String(seconds));
        }
    });

    it("gives the codes of RFC 4226 for the counters 0 to 9", function () {
        const code = ["755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583", "399871", "520489"];
        code.forEach((item, step) => assert.equal(getCode(secret, step), item, String(step)));
    });

    it("pads a code to 6 digits", function () {
        assert.equal(getCode(secret, getStep(1234567890 * 1000)), "005924");
    });

    it("steps every 30 seconds", function () {
        assert.equal(getStep(0), 0);
        assert.equal(getStep(29999), 0);
        assert.equal(getStep(30000), 1);
        assert.equal(getStep(59000), 1);
        assert.equal(getStep(1111111109000), 37037036);
    });
});

describe("totp window", function () {
    /** a moment within step 100 */
    const time = 100 * 30 * 1000 + 12345;

    it("finds the step of the current code", function () {
        assert.equal(findStep(secret, getCode(secret, 100), 1, time), 100);
        assert.equal(findStep(secret, getCode(secret, 100), 0, time), 100);
    });

    it("finds the code of the previous and the next step within the window", function () {
        assert.equal(findStep(secret, getCode(secret, 99), 1, time), 99);
        assert.equal(findStep(secret, getCode(secret, 101), 1, time), 101);
    });

    it("refuses a code out of the window", function () {
        assert.equal(findStep(secret, getCode(secret, 98), 1, time), null);
        assert.equal(findStep(secret, getCode(secret, 102), 1, time), null);
        assert.equal(findStep(secret, getCode(secret, 99), 0, time), null);
        assert.equal(findStep(secret, getCode(secret, 98), 2, time), 98);
    });

    it("refuses the code of another secret", function () {
        const other = createSecret();
        const code = getCode(other, 100);
        // a code of another secret could by chance be one of ours
        const ours = [99, 100, 101].map(step => getCode(secret, step));
        if (!ours.includes(code)) {
            assert.equal(findStep(secret, code, 1, time), null);
        }
    });

    it("takes a code with spaces", function () {
        const code = getCode(secret, 100);
        assert.equal(findStep(secret, `${code.slice(0, 3)} ${code.slice(3)}`, 1, time), 100);
        assert.equal(findStep(secret, ` ${code}\n`, 1, time), 100);
    });

    it("refuses what is no code of 6 digits", function () {
        const code = getCode(secret, 100);
        for (const value of ["", code.slice(0, 5), `${code}0`, "abcdef", `${code.slice(0, 5)}x`, "１２３４５６", `-${code.slice(1)}`]) {
            assert.equal(findStep(secret, value, 1, time), null, value);
        }
        assert.equal(findStep(secret, undefined as unknown as string, 1, time), null);
        assert.equal(findStep(secret, null as unknown as string, 1, time), null);
    });

    it("takes the clock of the moment by default", function () {
        assert.equal(findStep(secret, getCode(secret, getStep()), 0), getStep());
    });
});

describe("base32", function () {
    it("encodes the test vectors of RFC 4648 without padding", function () {
        const vector: [string, string][] = [
            ["", ""],
            ["f", "MY"],
            ["fo", "MZXQ"],
            ["foo", "MZXW6"],
            ["foob", "MZXW6YQ"],
            ["fooba", "MZXW6YTB"],
            ["foobar", "MZXW6YTBOI"]
        ];
        for (const [plain, encoded] of vector) {
            assert.equal(encodeBase32(Buffer.from(plain)), encoded, plain);
            assert.equal(decodeBase32(encoded).toString(), plain, encoded);
        }
    });

    it("decodes with padding, in lower case, with spaces and hyphens", function () {
        assert.equal(decodeBase32("MZXW6YTBOI======").toString(), "foobar");
        assert.equal(decodeBase32("mzxw6ytboi").toString(), "foobar");
        assert.equal(decodeBase32("MZXW 6YTB OI").toString(), "foobar");
        assert.equal(decodeBase32("MZXW-6YTB-OI").toString(), "foobar");
        assert.equal(decodeBase32("gezd gnbv gy3t qojq gezd gnbv gy3t qojq").toString(), "12345678901234567890");
    });

    it("refuses characters outside the alphabet", function () {
        for (const value of ["MZXW0", "MZXW1", "MZXW8", "MZXW9", "MZ.XW", "MZXW6Ü"]) {
            assert.throws(() => decodeBase32(value), (error: unknown) => error === "invalid base32", value);
        }
    });

    it("reads back every byte value and long inputs", function () {
        const all = Buffer.from(Array.from({ length: 256 }, (_, index) => index));
        assert.deepEqual(decodeBase32(encodeBase32(all)), all);
        for (let length = 0; length < 40; length++) {
            const buffer = crypto.randomBytes(length);
            assert.deepEqual(decodeBase32(encodeBase32(buffer)), buffer, String(length));
        }
        const long = crypto.randomBytes(5000);
        assert.deepEqual(decodeBase32(encodeBase32(long)), long);
    });

    it("creates a secret of 20 random bytes", function () {
        const created = createSecret();
        assert.match(created, /^[A-Z2-7]{32}$/);
        assert.equal(decodeBase32(created).length, 20);
        assert.notEqual(createSecret(), created);
    });
});

describe("otpauth address", function () {
    it("names issuer, account and the parameters of the codes", function () {
        const uri = getUri(secret, "hubsome", "member@example.com");
        assert.equal(
            uri,
            `otpauth://totp/hubsome%3Amember%40example.com?secret=${secret}&issuer=hubsome&algorithm=SHA1&digits=6&period=30`
        );
    });

    it("encodes characters of issuer and account that would break the address", function () {
        const uri = new URL(getUri(secret, "My Shop & Co/1?", "a+b@example.com#x"));
        assert.equal(uri.protocol, "otpauth:");
        assert.equal(uri.host, "totp");
        assert.equal(decodeURIComponent(uri.pathname), "/My Shop & Co/1?:a+b@example.com#x");
        assert.equal(uri.searchParams.get("issuer"), "My Shop & Co/1?");
        assert.equal(uri.searchParams.get("secret"), secret);
        assert.equal(uri.hash, "");
        assert.equal([...uri.searchParams.keys()].join(","), "secret,issuer,algorithm,digits,period");
    });
});
