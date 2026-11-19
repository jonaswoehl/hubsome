import type { BackupDataset } from "@src/types/index.js";

import { getEncryptedKeyIdAll } from "@src/scripts/shared/password.js";
import { hasKey, importKey, unwrapKeys } from "@src/scripts/shared/secret.js";

/**
 * the keys a backup needs that the keyring lacks - read from its values, as `meta.key` may be missing (a backup from
 * before the keyring) or not match them (a backup changed by hand)
 */
export function getBackupKeyMissing(backupData: BackupDataset): string[] {
    const id = new Set([...(backupData.meta?.key ?? []), ...getEncryptedKeyIdAll(JSON.stringify(backupData.data ?? {}))]);
    return [...id].filter(item => !hasKey(item));
}

/**
 * puts the keys of a backup downloaded with a passphrase into the keyring - only those that are missing, so a
 * backup of this instance asks for no passphrase
 */
export async function importBackupKeys(backupData: BackupDataset, passphrase: string | null | undefined): Promise<void> {
    if (getBackupKeyMissing(backupData).length === 0 || !backupData.meta?.key_wrapped) {
        return;
    }
    if (!passphrase) {
        throw "the backup needs its passphrase, as its keys are not in the keyring of this instance";
    }
    for (const master of await unwrapKeys(backupData.meta.key_wrapped, passphrase)) {
        importKey(master);
    }
}
