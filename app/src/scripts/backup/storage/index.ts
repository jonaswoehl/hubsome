import type { BackupStorage, BackupTarget } from "@types";

import { decrypt } from "@src/scripts/shared/password.js";
import { createFtp } from "./ftp.js";
import { createGoogleDrive } from "./google-drive.js";
import { createS3 } from "./s3.js";
import { createSftp } from "./sftp.js";

/** 
 * the values of a target that are stored encrypted - by the type of the target 
 */
export const targetSecret: Record<BackupTarget["type"], string[]> = {
    s3: ["secret_key"],
    google_drive: ["client_secret", "refresh_token", "service_account_secret"],
    ftp: ["password", "private_key"]
};

/** 
 * the storage of a target as it is stored - its secrets are decrypted here only 
 */
export function getStorage(target: BackupTarget): BackupStorage {
    const config: Record<string, unknown> = { ...target.config };
    for (const key of targetSecret[target.type]) {
        if (typeof config[key] === "string" && config[key]) {
            config[key] = decrypt(config[key]);
        }
    }
    switch (target.type) {
        case "s3":
            return createS3(config as never);
        case "google_drive":
            return createGoogleDrive(config as never);
        case "ftp":
            // targets stored before SFTP have no protocol - they are FTP
            return config.protocol === "sftp" ? createSftp(config as never) : createFtp(config as never);
    }
}
