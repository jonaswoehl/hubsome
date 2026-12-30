import type { Backup, BackupDataset, BackupRun, BackupStorage, File, Setting, SettingCoreBackup, User } from "@types";

import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import escapeHtml from "escape-html";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import { runExclusive } from "@src/scripts/core/cluster/exclusive.js";
import database from "@src/scripts/database/index.js";
import send from "@src/scripts/email/send.js";
import { translateMail } from "@src/scripts/email/render.js";
import { makePathAbsolute } from "@src/scripts/file/utility.js";
import hook from "@src/scripts/hook/index.js";
import { getDefault as getLocaleDefault } from "@src/scripts/locale/request.js";
import { format } from "@src/scripts/shared/date.js";
import { escapeRegExp } from "@src/scripts/shared/regex.js";
import { decrypt } from "@src/scripts/shared/password.js";
import { wrapKeys } from "@src/scripts/shared/secret.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";
import { getStorage } from "./storage/index.js";

/** how the backups of the plan are named on the instance - only those are deleted when there are too many */
const namePrefix = "auto_";

/** the directories (see `config.app`) that go into the archive - what the instance can not make anew */
const contentDirectory = ["media", "file", "theme"] as const;

const stampPattern = "\\d{4}-\\d{2}-\\d{2}_\\d{2}-\\d{2}-\\d{2}";

/** 
 * the name of the instance in the files of a target, so several share one - its host 
 */
export function getInstanceName(rootUrl: string): string {
    let host = "hubsome";
    try {
        host = new URL(rootUrl).host;
    } catch {
        // an instance without a valid address
    }
    return host.toLowerCase().replace(/[^a-z0-9.-]+/g, "-");
}

/** 
 * the files of this instance that are older than the newest `keep` backups - never one hubsome did not make 
 */
export function getOutdated<T extends { name: string }>(files: T[], instance: string, keep: number): T[] {
    const pattern = new RegExp(`^${escapeRegExp(instance)}_(${stampPattern})(?:\\.json|_content\\.tar\\.gz)$`);
    const own = files.flatMap(file => {
        const stamp = pattern.exec(file.name)?.[1];
        return stamp ? [{ file, stamp }] : [];
    });
    const kept = new Set([...new Set(own.map(item => item.stamp))].sort().reverse().slice(0, Math.max(keep, 1)));
    return own.filter(item => !kept.has(item.stamp)).map(item => item.file);
}

/**
 * a directory of its own in content/temporary for the files of a run - content/temporary is made if it is missing, as
 * only the entrypoint of the image makes it. `error` says why there is none
 */
async function makeTemporary(): Promise<{ directory: string | null; error: string | null }> {
    try {
        await fs.mkdir(config.app.temporary.path_absolute, { recursive: true });
        return { directory: await fs.mkdtemp(path.join(config.app.temporary.path_absolute, "backup-")), error: null };
    } catch (error) {
        return { directory: null, error: getErrorMessage(error) };
    }
}

async function toFile(filePath: string, name: string): Promise<{ path: string; name: string; size: number }> {
    return { path: filePath, name, size: (await fs.stat(filePath)).size };
}

/** the lock of a run - another one than that of the schedule job `backup`, which holds its own while it calls this */
const lockName = "backup-run";

/**
 * makes a backup and copies it to the targets of the plan - by the schedule job, or by hand. a target that fails does not
 * stop the others. the oldest ones beyond `keep` are deleted, on the instance and at each target the new one arrived at.
 * one at a time, also across the instances (`runExclusive`): null when one is being made already
 */
export async function runBackup(createdBy: string = "core"): Promise<BackupRun | null> {
    let run: BackupRun | null = null;
    await runExclusive(lockName, async function () {
        run = await make(createdBy);
    });
    return run;
}

async function make(createdBy: string): Promise<BackupRun> {
    const setting = core.cache.core.get<Setting>("setting");
    const plan = setting.core.backup;
    const at = new Date();
    const stamp = format(at, "yy-mm-dd_hh-mm-ss", { timezone: config.app.timezone });
    const instance = getInstanceName(setting.core.link.root.url);
    const { directory, error: directoryError } = await makeTemporary();
    const result: Record<string, BackupRun> = {};
    const failed: string[] = [];
    try {
        const backup = await hook["backup/create"]({ name: `${namePrefix}${stamp}`, created_by: createdBy, file_uuid: "" });
        const target = (plan.target ?? []).filter(item => item.active);
        if (target.length > 0) {
            if (!directory) {
                throw `the directory content/temporary can not be written: ${directoryError}`;
            }
            const files = [await toFile(await prepare(backup, directory, plan.password), `${instance}_${stamp}.json`)];
            if (plan.content) {
                files.push(await toFile(await archive(directory), `${instance}_${stamp}_content.tar.gz`));
            }
            for (const item of target) {
                try {
                    const storage: BackupStorage = getStorage(item);
                    for (const file of files) {
                        await storage.upload(file);
                    }
                    if (item.keep !== null) {
                        for (const { id } of getOutdated(await storage.list(), instance, item.keep)) {
                            await storage.remove(id);
                        }
                    }
                    result[item.uuid] = { at: at.toISOString(), status: "success", error: null };
                } catch (error) {
                    console.error(`[backup] the backup was not copied to ${item.name}`, error);
                    result[item.uuid] = { at: at.toISOString(), status: "error", error: getErrorMessage(error, 500) };
                    failed.push(`${item.name}: ${getErrorMessage(error, 500)}`);
                }
            }
        }
        await removeOutdated(plan.keep);
    } catch (error) {
        console.error("[backup] the backup failed", error);
        failed.push(getErrorMessage(error, 500));
    } finally {
        if (directory) {
            await fs.rm(directory, { recursive: true, force: true });
        }
    }
    const run: BackupRun = { at: at.toISOString(), status: failed.length > 0 ? "error" : "success", error: failed.join("\n") || null };
    await database.setting.core.backup.setLast(run, result);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    if (failed.length > 0) {
        for (const recipient of getRecipient(plan.notify)) {
            await notify(recipient, instance, failed).catch(error => console.error("[backup] the mail about the failed backup was not sent", error));
        }
    }
    return run;
}

/** 
 * the backup as it leaves the instance - with the keys of its encrypted values, wrapped by the passphrase 
 */
async function prepare(backup: Backup, directory: string, password: string | null): Promise<string> {
    const file = backup.file as File;
    const source = makePathAbsolute(path.join(file.path, `${file.name}.${file.extension}`), "backup");
    if (!password) {
        return source;
    }
    const data: BackupDataset = JSON.parse(await fs.readFile(source, "utf-8"));
    if (data.meta.key?.length) {
        data.meta.key_wrapped = await wrapKeys(data.meta.key, decrypt(password));
    }
    const filePath = path.join(directory, "backup.json");
    await fs.writeFile(filePath, JSON.stringify(data));
    return filePath;
}

async function archive(directory: string): Promise<string> {
    const filePath = path.join(directory, "content.tar.gz");
    // each directory by its name, from where it lies - `-C` per directory, as they need not share a parent
    const existing: string[] = [];
    for (const item of contentDirectory) {
        const directoryPath = config.app[item].path_absolute;
        if (await fs.stat(directoryPath).then(stat => stat.isDirectory(), () => false)) {
            existing.push("-C", path.dirname(directoryPath), path.basename(directoryPath));
        }
    }
    await promisify(execFile)("tar", ["-czf", filePath, ...existing], { maxBuffer: 10_000_000 }).catch(function (error: { code?: unknown }) {
        // 1 of gnu tar: a file changed while it was read, e.g. an upload - the archive is complete otherwise
        if (error.code !== 1) {
            throw error;
        }
    });
    return filePath;
}

async function removeOutdated(keep: number): Promise<void> {
    const own = (core.cache.core.get<Backup>("backup") ?? [])
        .filter(item => new RegExp(`^${namePrefix}${stampPattern}$`).test(item.name))
        .sort((a, b) => b.name.localeCompare(a.name));
    for (const item of own.slice(Math.max(keep, 1))) {
        // deleted in the meantime, e.g. by hand
        if (await database.backup.data.get(item.uuid)) {
            await hook["backup/delete"](item.uuid);
        }
    }
}

/**
 * the addresses of the users who are told about a failed backup - one that was deleted or is switched off is left out
 */
function getRecipient(notify: SettingCoreBackup["notify"]): string[] {
    return (core.cache.core.get<User>("user") ?? []).filter(item => item.active && notify?.includes(item.uuid)).map(item => item.email);
}

async function notify(recipient: string, instance: string, failed: string[]): Promise<void> {
    const locale = getLocaleDefault();
    const subject = translateMail({ term: "The backup of {name} failed", de: "Das Backup von {name} ist fehlgeschlagen" }, locale, { name: instance });
    await send({
        subject,
        text: `${subject}\n\n${failed.join("\n")}`,
        html: `<h1>${escapeHtml(subject)}</h1><ul>${failed.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
    }, { email: recipient });
}
