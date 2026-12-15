/**
 * the keyring of the instance (see shared/secret.ts and docs/secrets.md): the key created on the first start, the
 * rotation, the keys of the environment, the derived keys and the keys handed out with a backup.
 * run with `npm test` after a build (`node --test` on the compiled files). the key directory is a temporary one and
 * `APP_SECRET` / `APP_SECRET_PREVIOUS` are set on the config, never read from the environment of the machine
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";

import * as config from "../config.js";
import * as secret from "../scripts/shared/secret.js";

type SecretModule = typeof secret;

const directoryRoot = fs.mkdtempSync(path.join(os.tmpdir(), "hubsome-secret-test-"));
let directoryCount = 0;
let importCount = 0;

/** points the key directory to a fresh temporary one and sets the keys of the environment */
function useEnvironment(active: string | null = null, previous: string[] = []): string {
    const directory = path.join(directoryRoot, String(directoryCount++));
    config.app.secret.path_absolute = directory;
    config.secret.active = active;
    config.secret.previous = previous;
    return directory;
}

/** a module of its own, with a keyring of its own - the keyring is loaded once per module */
async function importFresh(): Promise<SecretModule> {
    const url = new URL("../scripts/shared/secret.js", import.meta.url).href;
    return (await import(`${url}?${importCount++}`)) as SecretModule;
}

const passphrase = "correct horse battery staple";

after(() => fs.rmSync(directoryRoot, { recursive: true, force: true }));

describe("keyring without APP_SECRET", function () {
    let directory: string;

    before(() => {
        directory = useEnvironment();
    });

    it("creates a key on the first start and makes it the active one", function () {
        const key = secret.getActiveKey();
        assert.equal(key.source, "keyring");
        assert.equal(key.master.length, 32);
        assert.match(key.id, /^[0-9a-f]{16}$/);
        assert.equal(key.id, secret.getKeyId(key.master));
        assert.equal(fs.readFileSync(path.join(directory, "active"), "utf-8"), key.id);
        assert.equal(
            fs.readFileSync(path.join(directory, `${key.id}.key`), "utf-8"),
            key.master.toString("base64")
        );
    });

    it("keeps the key files readable by the owner only", function () {
        const key = secret.getActiveKey();
        assert.equal(fs.statSync(directory).mode & 0o777, 0o700);
        assert.equal(fs.statSync(path.join(directory, `${key.id}.key`)).mode & 0o777, 0o600);
        assert.equal(fs.statSync(path.join(directory, "active")).mode & 0o777, 0o600);
    });

    it("keeps the active key for the rest of the process", function () {
        assert.equal(secret.getActiveKey(), secret.getActiveKey());
        assert.equal(secret.getKey(secret.getActiveKey().id), secret.getActiveKey());
        assert.equal(secret.hasKey(secret.getActiveKey().id), true);
    });

    it("knows no key of an unknown id", function () {
        assert.equal(secret.getKey("0000000000000000"), null);
        assert.equal(secret.hasKey("0000000000000000"), false);
    });

    it("finds a key another process added to the directory", function () {
        const master = crypto.randomBytes(32);
        const id = secret.getKeyId(master);
        fs.writeFileSync(path.join(directory, `${id}.key`), master.toString("base64"));
        const key = secret.getKey(id);
        assert.notEqual(key, null);
        assert.deepEqual(key!.master, master);
        assert.equal(key!.source, "keyring");
    });

    it("skips a key file that is not 32 bytes long", function (context) {
        const warn = context.mock.method(console, "warn", () => {});
        const master = crypto.randomBytes(16);
        const id = secret.getKeyId(master);
        fs.writeFileSync(path.join(directory, `${id}.key`), master.toString("base64"));
        assert.equal(secret.getKey(id), null);
        assert.ok(warn.mock.callCount() >= 1);
    });

    it("imports a key without making it the active one", function () {
        const active = secret.getActiveKey();
        const master = crypto.randomBytes(32);
        const key = secret.importKey(master);
        assert.equal(key.id, secret.getKeyId(master));
        assert.equal(secret.getActiveKey(), active);
        assert.equal(secret.hasKey(key.id), true);
        assert.ok(fs.existsSync(path.join(directory, `${key.id}.key`)));
    });

    it("rotates to a new active key and keeps the former one", function () {
        const former = secret.getActiveKey();
        const key = secret.rotateKey();
        assert.notEqual(key.id, former.id);
        assert.equal(secret.getActiveKey(), key);
        assert.equal(fs.readFileSync(path.join(directory, "active"), "utf-8"), key.id);
        assert.ok(fs.existsSync(path.join(directory, `${former.id}.key`)));
        assert.equal(secret.getKey(former.id), former);
    });

    it("signs the session with the active key first and verifies with every other one", function () {
        const sessionSecret = secret.getSessionSecret();
        const active = secret.getActiveKey();
        assert.equal(sessionSecret[0], secret.deriveKey(active, "session").toString("hex"));
        assert.equal(new Set(sessionSecret).size, sessionSecret.length);
        assert.ok(sessionSecret.length >= 2);
    });

    it("refuses a rotation while APP_SECRET is set", function () {
        config.secret.active = "x".repeat(40);
        try {
            assert.throws(() => secret.rotateKey(), (error: unknown) => String(error).includes("APP_SECRET is set"));
        } finally {
            config.secret.active = null;
        }
    });

    it("loads the key named active in the directory on the next start", async function () {
        const active = secret.getActiveKey();
        // the directory of the keyring above, not a new one
        const fresh = await importFresh();
        assert.equal(fresh.getActiveKey().id, active.id);
        assert.deepEqual(fresh.getActiveKey().master, active.master);
    });

    it("refuses to start when the active key file is missing", async function () {
        const other = useEnvironment();
        fs.mkdirSync(other, { recursive: true });
        fs.writeFileSync(path.join(other, "active"), "0123456789abcdef");
        const fresh = await importFresh();
        assert.throws(() => fresh.getActiveKey(), (error: unknown) => String(error).includes("is missing"));
    });
});

describe("keyring with APP_SECRET", function () {
    const active = "a".repeat(32);
    const previous = ["b".repeat(32), "c".repeat(48)];

    it("takes APP_SECRET as the active key and never writes it to disk", async function () {
        const directory = useEnvironment(active, previous);
        const fresh = await importFresh();
        const key = fresh.getActiveKey();
        assert.equal(key.source, "environment");
        assert.deepEqual(key.master, crypto.createHash("sha256").update(active).digest());
        assert.equal(key.id, fresh.getKeyId(key.master));
        assert.deepEqual(fs.readdirSync(directory), []);
    });

    it("reads with the keys of APP_SECRET_PREVIOUS", async function () {
        useEnvironment(active, previous);
        const fresh = await importFresh();
        for (const value of previous) {
            const id = fresh.getKeyId(crypto.createHash("sha256").update(value).digest());
            assert.equal(fresh.getKey(id)?.source, "environment");
        }
        assert.equal(fresh.getSessionSecret().length, 3);
    });

    it("refuses an APP_SECRET shorter than 32 characters", async function () {
        useEnvironment("a".repeat(31));
        const fresh = await importFresh();
        assert.throws(() => fresh.getActiveKey(), (error: unknown) => String(error).includes("APP_SECRET has to be at least 32"));
    });

    it("refuses an APP_SECRET_PREVIOUS shorter than 32 characters", async function () {
        useEnvironment(active, ["short"]);
        const fresh = await importFresh();
        assert.throws(() => fresh.getActiveKey(), (error: unknown) => String(error).includes("APP_SECRET_PREVIOUS"));
    });

    it("refuses a rotation", async function () {
        useEnvironment(active);
        const fresh = await importFresh();
        fresh.getActiveKey();
        assert.throws(() => fresh.rotateKey(), (error: unknown) => String(error).includes("APP_SECRET is set"));
    });
});

describe("derived keys", function () {
    const key = { id: "derive-test-0001", master: crypto.randomBytes(32), source: "keyring" as const };

    it("derives a key of 32 bytes per purpose with hkdf", function () {
        const encryption = secret.deriveKey(key, "encryption");
        assert.equal(encryption.length, 32);
        assert.deepEqual(
            encryption,
            Buffer.from(crypto.hkdfSync("sha256", key.master, Buffer.alloc(0), "hubsome:encryption", 32))
        );
    });

    it("derives a different key for the session than for the encryption", function () {
        assert.notDeepEqual(secret.deriveKey(key, "encryption"), secret.deriveKey(key, "session"));
        assert.notDeepEqual(secret.deriveKey(key, "encryption"), key.master);
    });

    it("derives the same key again", function () {
        assert.deepEqual(secret.deriveKey(key, "session"), secret.deriveKey(key, "session"));
    });

    it("derives different keys from different masters", function () {
        const other = { id: "derive-test-0002", master: crypto.randomBytes(32), source: "keyring" as const };
        assert.notDeepEqual(secret.deriveKey(key, "encryption"), secret.deriveKey(other, "encryption"));
    });

    it("names a key by an id of 16 hex characters that does not reveal it", function () {
        const master = crypto.randomBytes(32);
        const id = secret.getKeyId(master);
        assert.match(id, /^[0-9a-f]{16}$/);
        assert.equal(secret.getKeyId(master), id);
        assert.notEqual(secret.getKeyId(crypto.randomBytes(32)), id);
        assert.ok(!master.toString("hex").includes(id));
    });
});

describe("keys handed out with a backup", function () {
    let fresh: SecretModule;

    before(async () => {
        useEnvironment();
        fresh = await importFresh();
        fresh.getActiveKey();
        fresh.rotateKey();
    });

    it("needs a passphrase of at least 12 characters", async function () {
        assert.equal(secret.passphraseLengthMin, 12);
        const id = [fresh.getActiveKey().id];
        await assert.rejects(fresh.wrapKeys(id, "a".repeat(11)), (error: unknown) => String(error).includes("at least 12"));
        const wrapped = await fresh.wrapKeys(id, "a".repeat(12));
        assert.equal(wrapped.kdf, "scrypt");
    });

    it("gives the keys back with the right passphrase", async function () {
        assert.equal(fresh.getSessionSecret().length, 2);
        const active = fresh.getActiveKey();
        const former = fs
            .readdirSync(config.app.secret.path_absolute)
            .filter(name => name.endsWith(".key"))
            .map(name => name.slice(0, -4))
            .find(id => id !== active.id)!;
        const wrapped = await fresh.wrapKeys([active.id, former], passphrase);
        assert.ok(!JSON.stringify(wrapped).includes(active.master.toString("base64")));
        const master = await fresh.unwrapKeys(wrapped, passphrase);
        assert.deepEqual(
            master.map(item => fresh.getKeyId(item)).sort(),
            [active.id, former].sort()
        );
        assert.deepEqual(master.find(item => fresh.getKeyId(item) === active.id), active.master);
    });

    it("refuses a wrong passphrase", async function () {
        const wrapped = await fresh.wrapKeys([fresh.getActiveKey().id], passphrase);
        await assert.rejects(fresh.unwrapKeys(wrapped, `${passphrase}!`), (error: unknown) => error === "the passphrase is wrong");
    });

    it("refuses a backup whose keys were changed", async function () {
        const wrapped = await fresh.wrapKeys([fresh.getActiveKey().id], passphrase);
        const data = Buffer.from(wrapped.data, "base64");
        data[0]! ^= 1;
        await assert.rejects(
            fresh.unwrapKeys({ ...wrapped, data: data.toString("base64") }, passphrase),
            (error: unknown) => error === "the passphrase is wrong"
        );
    });

    it("refuses to wrap a key that is not in the keyring", async function () {
        await assert.rejects(fresh.wrapKeys(["0000000000000000"], passphrase), (error: unknown) => String(error).includes("not in the keyring"));
    });

    it("refuses an unknown key derivation and parameters out of range", async function () {
        const wrapped = await fresh.wrapKeys([fresh.getActiveKey().id], passphrase);
        await assert.rejects(
            fresh.unwrapKeys({ ...wrapped, kdf: "argon2" as "scrypt" }, passphrase),
            (error: unknown) => String(error).includes("unknown key derivation")
        );
        for (const parameter of [{ N: 2 ** 21 }, { N: 2 ** 13 }, { r: 0 }, { r: 17 }, { p: 0 }, { p: 5 }, { N: Number.NaN }]) {
            await assert.rejects(
                fresh.unwrapKeys({ ...wrapped, ...parameter }, passphrase),
                (error: unknown) => String(error).includes("out of range"),
                JSON.stringify(parameter)
            );
        }
    });

    it("refuses a key whose id does not match it", async function () {
        // wrapped the way wrapKeys does, but with a key under another id
        const parameter = { N: 2 ** 14, r: 8, p: 1 };
        const salt = crypto.randomBytes(16);
        const iv = crypto.randomBytes(12);
        const wrapKey = crypto.scryptSync(passphrase, salt, 32, { ...parameter, maxmem: 128 * parameter.N * parameter.r * 2 });
        const cipher = crypto.createCipheriv("aes-256-gcm", wrapKey, iv);
        const plain = JSON.stringify({ "0000000000000000": crypto.randomBytes(32).toString("base64") });
        const data = Buffer.concat([cipher.update(plain, "utf-8"), cipher.final()]);
        const wrapped = {
            kdf: "scrypt" as const,
            ...parameter,
            salt: salt.toString("base64"),
            iv: iv.toString("base64"),
            tag: cipher.getAuthTag().toString("base64"),
            data: data.toString("base64")
        };
        await assert.rejects(fresh.unwrapKeys(wrapped, passphrase), (error: unknown) => String(error).includes("is damaged"));
    });
});
