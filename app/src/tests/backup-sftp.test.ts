/**
 * the SFTP target of the backups (backup/storage/sftp.ts) against a small SFTP server of ssh2 in this process, which
 * keeps its files in a temporary directory: the login with a password, keyboard-interactive and a key, the key of the
 * server and the upload, list and removal of a backup.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import type { AuthContext, Connection, SFTPWrapper } from "ssh2";
import type { AddressInfo } from "node:net";
import type { BackupTargetFtp } from "@src/types/index.js";

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { timingSafeEqual } from "node:crypto";
import ssh2 from "ssh2";

import { createSftp, getHostFingerprint, toHostFingerprint } from "@src/scripts/backup/storage/sftp.js";

const { STATUS_CODE } = ssh2.utils.sftp;

/**
 * a key pair - ssh2 makes one now and then that it can not read itself, another one is made then
 */
function generateKey(option: { passphrase?: string; cipher?: string; rounds?: number } = {}): { private: string; public: string } {
    for (;;) {
        const key = ssh2.utils.generateKeyPairSync("ed25519", option as never);
        if (![ssh2.utils.parseKey(key.private, option.passphrase), ssh2.utils.parseKey(key.public)].some(item => item instanceof Error)) {
            return key;
        }
    }
}

const hostKey = generateKey();
const userKey = generateKey({ passphrase: "key passphrase", cipher: "aes256-ctr", rounds: 4 });
const userKeyPublic = ssh2.utils.parseKey(userKey.public) as ssh2.ParsedKey;
const root = fs.mkdtempSync(path.join(os.tmpdir(), "hubsome-sftp-test-"));
const local = fs.mkdtempSync(path.join(os.tmpdir(), "hubsome-sftp-local-"));

/** whether the server takes a password only as keyboard-interactive, as many OpenSSH servers do */
let passwordInteractiveOnly = false;
let server: ssh2.Server;
let port = 0;

/**
 * a path of the client in the temporary directory - `/` is its root, a relative path starts there as well
 */
function toLocal(remote: string): string {
    return path.join(root, path.posix.resolve("/", remote));
}

/**
 * the long name of a directory entry as `ls -l` shows it - the client takes the type from its first character
 */
function toLongname(name: string, stat: fs.Stats): string {
    return `${stat.isDirectory() ? "d" : "-"}rw-r--r-- 1 user user ${stat.size} Jan 1 00:00 ${name}`;
}

/**
 * the attributes of a file of the temporary directory
 */
function toAttributes(stat: fs.Stats) {
    return { mode: stat.mode, uid: 0, gid: 0, size: stat.size, atime: Math.floor(stat.atimeMs / 1000), mtime: Math.floor(stat.mtimeMs / 1000) };
}

/**
 * the login: `secret` as password (or keyboard-interactive), or the key of the user
 */
function authenticate(context: AuthContext) {
    if (context.username !== "backup") {
        return context.reject();
    }
    if (context.method === "password" && !passwordInteractiveOnly) {
        return context.password === "secret" ? context.accept() : context.reject();
    }
    if (context.method === "keyboard-interactive") {
        return context.prompt([{ prompt: "Password: ", echo: false }], answers => (answers[0] === "secret" ? context.accept() : context.reject()));
    }
    if (context.method === "publickey") {
        const same = context.key.algo === userKeyPublic.type && timingSafeEqual(context.key.data, userKeyPublic.getPublicSSH());
        if (!same || (context.signature && !userKeyPublic.verify(context.blob!, context.signature, context.hashAlgo))) {
            return context.reject();
        }
        return context.accept();
    }
    context.reject(passwordInteractiveOnly ? ["keyboard-interactive", "publickey"] : ["password", "publickey"]);
}

/**
 * what the client asks of the SFTP server, on the files of the temporary directory
 */
function serveSftp(sftp: SFTPWrapper) {
    const handles = new Map<number, { fd?: number; entries?: string[]; directory?: string }>();
    let next = 0;

    function handle(entry: { fd?: number; entries?: string[]; directory?: string }): Buffer {
        const id = next++;
        handles.set(id, entry);
        const buffer = Buffer.alloc(4);
        buffer.writeUInt32BE(id);
        return buffer;
    }

    function answer(id: number, action: () => void) {
        try {
            action();
        } catch (error) {
            sftp.status(id, (error as NodeJS.ErrnoException).code === "ENOENT" ? STATUS_CODE.NO_SUCH_FILE : STATUS_CODE.FAILURE);
        }
    }

    sftp.on("REALPATH", (id, remote) => sftp.name(id, [{ filename: path.posix.resolve("/", remote), longname: "", attrs: {} as never }]));
    sftp.on("STAT", (id, remote) => answer(id, () => sftp.attrs(id, toAttributes(fs.statSync(toLocal(remote))))));
    sftp.on("LSTAT", (id, remote) => answer(id, () => sftp.attrs(id, toAttributes(fs.lstatSync(toLocal(remote))))));
    sftp.on("FSTAT", (id, buffer) => answer(id, () => sftp.attrs(id, toAttributes(fs.fstatSync(handles.get(buffer.readUInt32BE())!.fd!)))));
    sftp.on("SETSTAT", id => sftp.status(id, STATUS_CODE.OK));
    sftp.on("FSETSTAT", id => sftp.status(id, STATUS_CODE.OK));
    sftp.on("OPEN", (id, remote, flags) => answer(id, () => sftp.handle(id, handle({ fd: fs.openSync(toLocal(remote), ssh2.utils.sftp.flagsToString(flags) ?? "r") }))));
    sftp.on("WRITE", (id, buffer, offset, data) => answer(id, () => {
        fs.writeSync(handles.get(buffer.readUInt32BE())!.fd!, data, 0, data.length, offset);
        sftp.status(id, STATUS_CODE.OK);
    }));
    sftp.on("OPENDIR", (id, remote) => answer(id, () => sftp.handle(id, handle({ entries: fs.readdirSync(toLocal(remote)), directory: toLocal(remote) }))));
    sftp.on("READDIR", (id, buffer) => {
        const entry = handles.get(buffer.readUInt32BE())!;
        if (!entry.entries?.length) {
            return sftp.status(id, STATUS_CODE.EOF);
        }
        const names = entry.entries.splice(0).map(name => {
            const stat = fs.statSync(path.join(entry.directory!, name));
            return { filename: name, longname: toLongname(name, stat), attrs: toAttributes(stat) };
        });
        sftp.name(id, names);
    });
    sftp.on("CLOSE", (id, buffer) => {
        const entry = handles.get(buffer.readUInt32BE());
        if (entry?.fd !== undefined) {
            fs.closeSync(entry.fd);
        }
        handles.delete(buffer.readUInt32BE());
        sftp.status(id, STATUS_CODE.OK);
    });
    sftp.on("REMOVE", (id, remote) => answer(id, () => {
        fs.unlinkSync(toLocal(remote));
        sftp.status(id, STATUS_CODE.OK);
    }));
    sftp.on("RENAME", (id, from, to) => answer(id, () => {
        fs.renameSync(toLocal(from), toLocal(to));
        sftp.status(id, STATUS_CODE.OK);
    }));
    sftp.on("MKDIR", (id, remote) => answer(id, () => {
        fs.mkdirSync(toLocal(remote));
        sftp.status(id, STATUS_CODE.OK);
    }));
}

/**
 * the config of a target at the server of the test
 */
function target(override: Partial<BackupTargetFtp["config"]> = {}): BackupTargetFtp["config"] {
    return {
        protocol: "sftp",
        host: "127.0.0.1",
        port,
        user: "backup",
        password: "secret",
        path: null,
        secure: "explicit",
        certificate_any: false,
        private_key: null,
        host_key: null,
        ...override
    };
}

/**
 * a backup file on this machine to upload
 */
function backupFile(name: string, content = "{\"backup\":true}") {
    const file = path.join(local, name);
    fs.writeFileSync(file, content);
    return { path: file, name, size: Buffer.byteLength(content) };
}

before(async function () {
    server = new ssh2.Server({ hostKeys: [hostKey.private] }, (client: Connection) => {
        client.on("authentication", authenticate);
        client.on("ready", () => client.on("session", accept => accept().on("sftp", accept => serveSftp(accept()))));
        client.on("error", () => {});
    });
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
});

after(function () {
    server.close();
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(local, { recursive: true, force: true });
});

describe("fingerprint of the key of a server", function () {
    const fingerprint = getHostFingerprint((ssh2.utils.parseKey(hostKey.public) as ssh2.ParsedKey).getPublicSSH());

    it("is the one of ssh-keygen -l", function () {
        assert.match(fingerprint, /^SHA256:[A-Za-z0-9+/]{43}$/);
    });

    it("is read from the fingerprint, the line of ssh-keygen -lf, the public key and a line of ssh-keyscan", function () {
        assert.equal(toHostFingerprint(fingerprint), fingerprint);
        assert.equal(toHostFingerprint(`256 ${fingerprint} root@host (ED25519)`), fingerprint);
        assert.equal(toHostFingerprint(hostKey.public), fingerprint);
        assert.equal(toHostFingerprint(`[sftp.example.com]:2222 ${hostKey.public}`), fingerprint);
    });

    it("is null for anything else", function () {
        assert.equal(toHostFingerprint("not a key"), null);
        assert.equal(toHostFingerprint("SHA256:short"), null);
    });
});

describe("SFTP target", function () {
    it("uploads, lists and removes a backup, in a directory it makes itself", async function () {
        const storage = createSftp(target({ path: "/backups/hub" }));
        await storage.upload(backupFile("host_2026-12-23_03-00.json"));
        assert.equal(fs.readFileSync(path.join(root, "backups/hub/host_2026-12-23_03-00.json"), "utf8"), "{\"backup\":true}");
        assert.deepEqual(await storage.list(), [{ id: "host_2026-12-23_03-00.json", name: "host_2026-12-23_03-00.json" }]);
        await storage.remove("host_2026-12-23_03-00.json");
        assert.deepEqual(await storage.list(), []);
    });

    it("takes a file that is gone already as removed", async function () {
        await createSftp(target()).remove("missing.json");
    });

    it("logs in with keyboard-interactive when the server takes no password", async function () {
        passwordInteractiveOnly = true;
        try {
            assert.deepEqual(await createSftp(target()).list(), []);
        } finally {
            passwordInteractiveOnly = false;
        }
    });

    it("logs in with a key, whose passphrase is the password", async function () {
        assert.deepEqual(await createSftp(target({ private_key: userKey.private, password: "key passphrase" })).list(), []);
    });

    it("says that a key can not be read without its passphrase", async function () {
        await assert.rejects(createSftp(target({ private_key: userKey.private, password: null })).list(), /private key can not be read - if it has a passphrase/);
    });

    it("refuses a wrong password", async function () {
        await assert.rejects(createSftp(target({ password: "wrong" })).list(), /^SFTP .*authentication/i);
    });

    it("takes the server with the fingerprint of its key", async function () {
        const fingerprint = toHostFingerprint(hostKey.public)!;
        assert.deepEqual(await createSftp(target({ host_key: fingerprint })).list(), []);
    });

    it("refuses a server with another key and names the one it has", async function () {
        const other = toHostFingerprint(generateKey().public)!;
        await assert.rejects(
            createSftp(target({ host_key: other })).list(),
            (error: unknown) => String(error).includes(toHostFingerprint(hostKey.public)!) && String(error).includes(other)
        );
    });
});
