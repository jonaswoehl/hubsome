import type { BackupStorage, BackupTargetFtp } from "@types";
import type { KeyboardInteractiveAuthMethod, PasswordAuthMethod, PublicKeyAuthMethod } from "ssh2";

import { createHash } from "node:crypto";
import { posix } from "node:path";
import ssh2 from "ssh2";
import SftpClient from "ssh2-sftp-client";
import { getErrorMessage } from "@src/scripts/shared/status.js";

/**
 * the fingerprint of the key of a server as `ssh-keygen -l` shows it: `SHA256:` and the hash in base64, without padding
 */
export function getHostFingerprint(key: Buffer): string {
    return `SHA256:${createHash("sha256").update(key).digest("base64").replace(/=+$/, "")}`;
}

/**
 * the fingerprint of the key of a server from what an admin has at hand: the fingerprint (`SHA256:…`, also the whole
 * line of `ssh-keygen -lf`), the public key (`ssh-ed25519 AAAA…`) or a line of `ssh-keyscan` or `known_hosts`. null if
 * it is none of them
 */
export function toHostFingerprint(value: string): string | null {
    const fingerprint = /SHA256:([A-Za-z0-9+/]{43})=?/.exec(value);
    if (fingerprint) {
        return `SHA256:${fingerprint[1]}`;
    }
    const key = /(?:^|\s)(?:ssh|ecdsa|sk)-[\w@.-]+\s+(AAAA[A-Za-z0-9+/]+={0,2})(?:\s|$)/.exec(value.trim());
    return key ? getHostFingerprint(Buffer.from(key[1]!, "base64")) : null;
}

/**
 * how to log in: with the key (the password is its passphrase), or with the password - also when the server asks for
 * it as keyboard-interactive, as many OpenSSH servers do
 */
function getAuthentication(config: BackupTargetFtp["config"]): (PublicKeyAuthMethod | PasswordAuthMethod | KeyboardInteractiveAuthMethod)[] {
    const username = config.user;
    if (config.private_key) {
        const key = ssh2.utils.parseKey(config.private_key, config.password ?? undefined);
        if (key instanceof Error) {
            throw new Error(`the private key can not be read${config.password ? "" : " - if it has a passphrase, enter it as password"}: ${key.message}`);
        }
        return [{ type: "publickey", username, key }];
    }
    const password = config.password ?? "";
    return [
        { type: "password", username, password },
        {
            type: "keyboard-interactive",
            username,
            prompt: (_name, _instructions, _language, prompts, finish) => finish(prompts.map(() => password))
        }
    ];
}

/**
 * a directory of a server over SFTP (SSH) - logs in with a password or a private key, and takes the server only with
 * the fingerprint of its key in `host_key`, if one is given
 */
export function createSftp(config: BackupTargetFtp["config"]): BackupStorage {
    const directory = config.path || ".";

    async function run<T>(action: (client: SftpClient) => Promise<T>): Promise<T> {
        // the global listeners only log - an error of an action rejects its promise anyway
        const client = new SftpClient("backup", { error: () => {}, end: () => {}, close: () => {} });
        let hostSeen: string | null = null;
        try {
            await client.connect({
                host: config.host,
                port: config.port || 22,
                username: config.user,
                readyTimeout: 30_000,
                authHandler: getAuthentication(config),
                hostVerifier: (key: Buffer) => {
                    hostSeen = getHostFingerprint(key);
                    return !config.host_key || hostSeen === config.host_key;
                }
            });
            if (config.path && !(await client.exists(config.path))) {
                await client.mkdir(config.path, true);
            }
            return await action(client);
        } catch (error) {
            if (config.host_key && hostSeen && hostSeen !== config.host_key) {
                throw `SFTP the key of the server has the fingerprint ${hostSeen}, not the one stored (${config.host_key})`;
            }
            throw `SFTP ${getErrorMessage(error)}`;
        } finally {
            await client.end().catch(() => {});
        }
    }
    return {
        async upload(file) {
            await run(async function (client) {
                // under another name until it is complete, so a broken upload is never taken for a backup
                const target = posix.join(directory, file.name);
                const part = `${target}.part`;
                await client.put(file.path, part);
                const { size } = await client.stat(part);
                if (size !== file.size) {
                    await client.delete(part, true);
                    throw new Error(`only ${size} of ${file.size} bytes arrived`);
                }
                await client.rename(part, target);
            });
        },
        list: () => run(async client => (await client.list(directory)).filter(item => item.type === "-").map(item => ({ id: item.name, name: item.name }))),
        // a file that is gone already is what was wanted
        remove: id => run(async client => void (await client.delete(posix.join(directory, id), true)))
    };
}
