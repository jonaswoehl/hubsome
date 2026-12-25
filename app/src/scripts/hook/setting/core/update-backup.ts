import type { BackupTarget, ResourceUUID, Setting, SettingCoreBackup, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { targetSecret } from "@src/scripts/backup/storage/index.js";
import { toHostFingerprint } from "@src/scripts/backup/storage/sftp.js";
import { decrypt, encrypt, getEncryptedKeyId } from "@src/scripts/shared/password.js";
import { passphraseLengthMin } from "@src/scripts/shared/secret.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { create as createUuid, verify } from "@src/scripts/shared/uuid.js";
import { toInteger, toText } from "@src/scripts/shared/validate.js";

const reason = "backup_invalid";

/**
 * the error of an input of the plan that is invalid
 */
function invalid(message: string): StatusError {
    return new StatusError(422, reason, message);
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

/**
 * the users who are told about a failed backup, each once - null for nobody. every one has to be a user, as the mail
 * goes to the address of the user
 */
function toNotify(value: unknown): ResourceUUID[] | null {
    if (value === null) {
        return null;
    }
    if (!Array.isArray(value) || value.some(item => typeof item !== "string")) {
        throw invalid("notify is a list of the uuids of users");
    }
    const user = new Set((core.cache.core.get<User>("user") ?? []).map(item => item.uuid));
    const missing = value.filter(item => !user.has(item));
    if (missing.length > 0) {
        throw invalid(`notify names no user: ${missing.join(", ")}`);
    }
    return value.length > 0 ? [...new Set(value as ResourceUUID[])] : null;
}

/**
 * the targets checked - null for none
 */
function toTargetAll(value: Record<string, any>[] | null, stored: SettingCoreBackup["target"]): SettingCoreBackup["target"] {
    if (!value || value.length === 0) {
        return null;
    }
    return value.map(item => toTarget(item, stored?.find(entry => entry.uuid === item.uuid)));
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
    const name = toText(input.name, "name", { max: 100, reason });
    const base = {
        uuid: typeof input.uuid === "string" && verify(input.uuid) ? input.uuid : createUuid(),
        name: name ?? { s3: "S3", google_drive: "Google Drive", ftp: "FTP" }[type],
        active: input.active !== false,
        keep: toInteger(input.keep, "keep", { min: 1, max: 1000, reason }),
        last: stored?.last ?? null
    };
    switch (type) {
        case "s3": {
            const endpoint = toText(config.endpoint, "endpoint", { max: 500, reason });
            if (endpoint && !/^https?:\/\/[^/\s]+\/?$/.test(endpoint)) {
                throw invalid("endpoint is an address without a path, e.g. https://s3.example.com");
            }
            const bucket = toText(config.bucket, "bucket", { max: 255, reason, required: true });
            if (!/^[a-zA-Z0-9._-]+$/.test(bucket)) {
                throw invalid("bucket is the name of a bucket");
            }
            return { ...base, type, config: { endpoint, region: toText(config.region, "region", { max: 100, reason }), bucket, prefix: toText(config.prefix, "prefix", { max: 500, reason }), access_key: toText(config.access_key, "access_key", { max: 500, reason, required: true }), path_style: config.path_style === true, secret_key: secret.secret_key ?? null } };
        }
        case "google_drive": {
            const folder = toText(config.folder_id, "folder_id", { max: 500, reason });
            const clientId = toText(config.client_id, "client_id", { max: 500, reason });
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
            const address = toText(config.host, "host", { max: 255, reason, required: true });
            // an address with sftp:// is taken for SFTP, if the protocol is not given
            const protocol = config.protocol ?? (/^sftp:\/\//i.test(address) ? "sftp" : "ftp");
            if (protocol !== "ftp" && protocol !== "sftp") {
                throw invalid("protocol is ftp or sftp");
            }
            const host = address.replace(/^(?:ftps?|sftp):\/\//i, "").replace(/\/.*$/, "");
            const secure = config.secure ?? "explicit";
            if (secure !== "none" && secure !== "explicit" && secure !== "implicit") {
                throw invalid("secure is none, explicit or implicit");
            }
            const hostKeyText = toText(config.host_key, "host_key", { max: 2000, reason });
            const hostKey = hostKeyText && toHostFingerprint(hostKeyText);
            if (hostKeyText && !hostKey) {
                throw invalid("host_key is the fingerprint of the key of the server (SHA256:…) or its public key, e.g. a line of ssh-keyscan");
            }
            return { ...base, name: name ?? (protocol === "sftp" ? "SFTP" : base.name), type, config: {
                protocol,
                host,
                port: toInteger(config.port, "port", { min: 1, max: 65535, reason }),
                user: toText(config.user, "user", { max: 500, reason, required: true }),
                path: toText(config.path, "path", { max: 500, reason }),
                secure,
                certificate_any: config.certificate_any === true,
                host_key: hostKey ?? null,
                password: secret.password ?? null,
                private_key: secret.private_key ?? null
            } };
        }
    }
}

/**
 * the plan of the backups hubsome makes on its own: whether and when (`schedule`, in the time zone of the instance), how
 * many stay (`keep`), whether the media, files and themes go along (`content`), the passphrase for the keys (`password`),
 * the users who are told when one fails (`notify`, their uuids) and where they are copied to (`target`: S3, Google
 * Drive, FTP or SFTP - null for none). a secret that is left out stays as it is stored, they are encrypted
 */
export default async function (
    input: Partial<Omit<SettingCoreBackup, "target">> & { target?: Record<string, any>[] | null },
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreBackup> {
    const stored = await database.setting.core.backup.get();
    if (input.target !== undefined && input.target !== null) {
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
    const notify = input.notify === undefined ? stored.notify : toNotify(input.notify);
    if (typeof input.password === "string" && input.password !== stored.password && input.password.trim() && input.password.trim().length < passphraseLengthMin) {
        throw invalid(`the passphrase needs at least ${passphraseLengthMin} characters`);
    }
    const next: SettingCoreBackup = {
        active: active === true,
        schedule: {
            interval: schedule.interval,
            time: schedule.time,
            weekday: toInteger(schedule.weekday, "schedule.weekday", { min: 1, max: 7, reason, required: true }),
            day: toInteger(schedule.day, "schedule.day", { min: 1, max: 28, reason, required: true })
        },
        keep: toInteger(input.keep ?? stored.keep, "keep", { min: 1, max: 1000, reason, required: true }),
        content: (input.content ?? stored.content) === true,
        password: toSecret(input.password, stored.password, "password"),
        notify,
        target: input.target === undefined ? stored.target : toTargetAll(input.target, stored.target),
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
