import type { BackupTarget, ResourceUUID, Setting, SettingCoreBackup } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { targetSecret } from "@src/scripts/backup/storage/index.js";
import { decrypt, encrypt, getEncryptedKeyId } from "@src/scripts/shared/password.js";
import { passphraseLengthMin } from "@src/scripts/shared/secret.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { isEmail } from "@src/scripts/shared/email.js";
import { create as createUuid, verify } from "@src/scripts/shared/uuid.js";

const invalid = (message: string) => new StatusError(422, "backup_invalid", message);

function toText(value: unknown, name: string, max = 500): string | null {
    if (value === null || value === undefined || value === "") {
        return null;
    }
    if (typeof value !== "string" || value.length > max) {
        throw invalid(`${name} is a text of at most ${max} characters or null`);
    }
    return value.trim() || null;
}

/**
 * a secret as it is stored: one that is left out stays, an empty text takes it out, one that is encrypted already (as
 * the listeners pass the stored targets on, from the cache) is taken as it is, everything else is encrypted
 */
function toSecret(value: unknown, stored: string | null | undefined, name: string): string | null {
    if (value === undefined || value === null) {
        return stored ?? null;
    }
    if (typeof value !== "string" || value.length > 10_000) {
        throw invalid(`${name} is a text`);
    }
    if (getEncryptedKeyId(value)) {
        try {
            decrypt(value);
        } catch (error) {
            throw invalid(`${name} can not be read: ${error}`);
        }
        return value;
    }
    return value.trim() ? encrypt(value.trim()) : null;
}

/**
 * whether two stored secrets hold the same value - the same one may be encrypted anew, e.g. after a rotation
 */
function isSameSecret(a: string | null | undefined, b: string | null | undefined): boolean {
    if (!a || !b) {
        return !a && !b;
    }
    try {
        return a === b || decrypt(a) === decrypt(b);
    } catch {
        return false;
    }
}

function toInteger(value: unknown, min: number, max: number, name: string): number {
    const number = Number(value);
    if (!Number.isInteger(number) || number < min || number > max) {
        throw invalid(`${name} is a whole number from ${min} to ${max}`);
    }
    return number;
}

function need(value: string | null, name: string): string {
    if (!value) {
        throw invalid(`the target needs ${name}`);
    }
    return value;
}

/**
 * a target checked, with its secrets encrypted - `stored` is the one of the same uuid as it is now
 */
export function toTarget(input: Record<string, any>, stored: BackupTarget | undefined): BackupTarget {
    const type = input.type as BackupTarget["type"];
    if (!(type in targetSecret)) {
        throw invalid(`the type of a target is one of ${Object.keys(targetSecret).join(", ")}`);
    }
    const config = (input.config ?? {}) as Record<string, unknown>;
    const configStored = (stored?.type === type ? stored.config : {}) as Record<string, string | null | undefined>;
    const secret = Object.fromEntries(targetSecret[type].map(key => [key, toSecret(config[key], configStored[key], key)]));
    const base = {
        uuid: typeof input.uuid === "string" && verify(input.uuid) ? input.uuid : createUuid(),
        name: toText(input.name, "name", 100) ?? { s3: "S3", google_drive: "Google Drive", ftp: "FTP" }[type],
        active: input.active !== false,
        keep: input.keep === null || input.keep === undefined || input.keep === "" ? null : toInteger(input.keep, 1, 1000, "keep"),
        last: stored?.last ?? null
    };
    switch (type) {
        case "s3": {
            const endpoint = toText(config.endpoint, "endpoint");
            if (endpoint && !/^https?:\/\/[^/\s]+\/?$/.test(endpoint)) {
                throw invalid("endpoint is an address without a path, e.g. https://s3.example.com");
            }
            const bucket = need(toText(config.bucket, "bucket", 255), "bucket");
            if (!/^[a-zA-Z0-9._-]+$/.test(bucket)) {
                throw invalid("bucket is the name of a bucket");
            }
            return { ...base, type, config: { endpoint, region: toText(config.region, "region", 100), bucket, prefix: toText(config.prefix, "prefix"), access_key: need(toText(config.access_key, "access_key"), "access_key"), path_style: config.path_style === true, secret_key: secret.secret_key ?? null } };
        }
        case "google_drive": {
            const folder = toText(config.folder_id, "folder_id");
            const clientId = toText(config.client_id, "client_id");
            if (secret.service_account_secret && !folder) {
                throw invalid("a service account needs folder_id, a folder of a shared drive it may write to - it has no storage of its own");
            }
            // the consent belongs to the client it was given to - another one asks for it anew
            const clientChanged = clientId !== (configStored.client_id ?? null) || !isSameSecret(secret.client_secret, configStored.client_secret);
            const tokenNew = !isSameSecret(secret.refresh_token, configStored.refresh_token);
            return { ...base, type, config: {
                client_id: clientId,
                // the address of the folder in the browser is taken as well
                folder_id: folder ? /folders\/([\w-]+)/.exec(folder)?.[1] ?? folder : null,
                client_secret: secret.client_secret ?? null,
                refresh_token: clientChanged && !tokenNew ? null : secret.refresh_token ?? null,
                service_account_secret: secret.service_account_secret ?? null
            } };
        }
        case "ftp": {
            const host = need(toText(config.host, "host", 255), "host").replace(/^ftps?:\/\//i, "").replace(/\/.*$/, "");
            const secure = config.secure ?? "explicit";
            if (secure !== "none" && secure !== "explicit" && secure !== "implicit") {
                throw invalid("secure is none, explicit or implicit");
            }
            return { ...base, type, config: { host, port: config.port ? toInteger(config.port, 1, 65535, "port") : null, user: need(toText(config.user, "user"), "user"), path: toText(config.path, "path"), secure, certificate_any: config.certificate_any === true, password: secret.password ?? null } };
        }
    }
}

/**
 * the plan of the backups hubsome makes on its own: whether and when (`schedule`, in the time zone of the instance), how
 * many stay (`keep`), whether the media, files and themes go along (`content`), the passphrase for the keys (`password`),
 * who is told when one fails (`notify`) and where they are copied to (`target`: S3, Google Drive, FTP). a secret that is
 * left out stays as it is stored, they are encrypted
 */
export default async function (
    input: Partial<Omit<SettingCoreBackup, "target">> & { target?: Record<string, any>[] },
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreBackup> {
    const stored = await database.setting.core.backup.get();
    if (input.target !== undefined) {
        if (!Array.isArray(input.target) || input.target.some(item => typeof item !== "object" || item === null || Array.isArray(item))) {
            throw invalid("target is a list of targets");
        }
        const uuid = input.target.map(item => item.uuid).filter(item => item !== undefined && item !== null);
        if (new Set(uuid).size !== uuid.length) {
            throw invalid("the uuid of a target is given once");
        }
    }
    const schedule = { ...stored.schedule, ...input.schedule };
    if (!["daily", "weekly", "monthly"].includes(schedule.interval)) {
        throw invalid("schedule.interval is daily, weekly or monthly");
    }
    if (typeof schedule.time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(schedule.time)) {
        throw invalid("schedule.time is a time like 03:00");
    }
    const active = input.active ?? stored.active;
    const notify = input.notify === undefined ? stored.notify : toText(input.notify, "notify", 255);
    if (notify && !isEmail(notify)) {
        throw invalid("notify is an email address or null");
    }
    if (typeof input.password === "string" && input.password !== stored.password && input.password.trim() && input.password.trim().length < passphraseLengthMin) {
        throw invalid(`the passphrase needs at least ${passphraseLengthMin} characters`);
    }
    const next: SettingCoreBackup = {
        active: active === true,
        schedule: {
            interval: schedule.interval,
            time: schedule.time,
            weekday: toInteger(schedule.weekday, 1, 7, "schedule.weekday"),
            day: toInteger(schedule.day, 1, 28, "schedule.day")
        },
        keep: toInteger(input.keep ?? stored.keep, 1, 1000, "keep"),
        content: (input.content ?? stored.content) === true,
        password: toSecret(input.password, stored.password, "password"),
        notify,
        target: input.target ? input.target.map(item => toTarget(item, stored.target.find(entry => entry.uuid === item.uuid))) : stored.target,
        since: stored.since,
        last: stored.last
    };
    // a plan that is switched on or moved waits for its next time, instead of making up for one that never was - field by
    // field, as the stored one comes from jsonb, which orders its keys otherwise
    const moved = (["interval", "time", "weekday", "day"] as const).some(key => stored.schedule[key] !== next.schedule[key]);
    if ((!stored.active && next.active) || moved) {
        next.since = new Date().toISOString();
    }
    await database.setting.core.backup.update(next, updatedBy);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.backup;
}
