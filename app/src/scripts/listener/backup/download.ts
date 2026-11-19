import type { BackupDataset, Context, ListenerTarget } from "@src/types/index.js";

import fs from "fs/promises";
import path from "path";

import core from "@src/scripts/core/index.js";
import { makePathAbsolute } from "@src/scripts/file/utility.js";
import { wrapKeys } from "@src/scripts/shared/secret.js";
import type { Backup, File } from "@src/types/index.js";

type ListenerOptions = {
    uuid: string;
};

/**
 * downloads a backup along with the keys its encrypted values need, encrypted with a passphrase - so it can be
 * restored on another instance, or on this one after its keys were lost. the stored backup stays without them
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, getValueFromTarget, locale } = utility;
    try {
        const passphrase = getValueFromTarget<string>("passphrase", target, "string") ?? "";
        const backup = core.cache.core.getResourceByKey<Backup>("backup", "uuid", options.uuid);
        if (!backup) {
            throw `can not find backup with uuid ${options.uuid}`;
        }
        const file = core.cache.core.getResourceByKey<File>("file", "uuid", backup.file_uuid);
        if (!file) {
            throw `can not find the file of the backup ${options.uuid}`;
        }
        client.execute("toggleLoadingOverlay", true);
        const pathAbsolute = makePathAbsolute(path.join(file.path, `${file.name}.${file.extension}`), "backup");
        const backupData: BackupDataset = JSON.parse(await fs.readFile(pathAbsolute, "utf-8"));
        backupData.meta.key_wrapped = await wrapKeys(backupData.meta.key ?? [], passphrase);
        client.execute("toggleLoadingOverlay", false);
        client.download(Buffer.from(JSON.stringify(backupData, null, 4), "utf-8"), `${file.name}.json`);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while downloading the backup: {error}", { error })
        );
    }
}
