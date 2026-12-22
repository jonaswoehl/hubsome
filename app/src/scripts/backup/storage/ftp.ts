import type { BackupStorage, BackupTargetFtp } from "@types";

import { Client } from "basic-ftp";
import { getErrorMessage } from "@src/scripts/shared/status.js";

/**
 * a directory of an FTP server - with TLS (`explicit`, the usual one, or `implicit`) or without, which sends the password
 * and the backup readable for everyone on the way
 */
export function createFtp(config: BackupTargetFtp["config"]): BackupStorage {
    async function run<T>(action: (client: Client) => Promise<T>): Promise<T> {
        const client = new Client(120_000);
        try {
            await client.access({
                host: config.host,
                port: config.port || (config.secure === "implicit" ? 990 : 21),
                user: config.user,
                password: config.password ?? "",
                secure: config.secure === "implicit" ? "implicit" : config.secure === "explicit",
                ...(config.certificate_any ? { secureOptions: { rejectUnauthorized: false } } : {})
            });
            if (config.path) {
                await client.ensureDir(config.path);
            }
            return await action(client);
        } catch (error) {
            throw `FTP ${getErrorMessage(error)}`;
        } finally {
            client.close();
        }
    }
    return {
        async upload(file) {
            await run(async function (client) {
                // under another name until it is complete, so a broken upload is never taken for a backup
                const part = `${file.name}.part`;
                await client.uploadFrom(file.path, part);
                const size = await client.size(part).catch(() => file.size);
                if (size !== file.size) {
                    await client.remove(part, true);
                    throw new Error(`only ${size} of ${file.size} bytes arrived`);
                }
                await client.rename(part, file.name);
            });
        },
        list: () => run(async client => (await client.list()).filter(item => item.isFile).map(item => ({ id: item.name, name: item.name }))),
        remove: id => run(async client => {
            try {
                await client.remove(id);
            } catch (error) {
                // a file that is gone already is what was wanted - 550 also means that it may not be deleted
                if ((await client.list()).some(item => item.name === id)) {
                    throw error;
                }
            }
        })
    };
}
