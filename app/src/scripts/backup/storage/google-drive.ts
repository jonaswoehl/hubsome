import type { BackupStorage, BackupTargetGoogleDrive } from "@types";

import crypto from "node:crypto";

import { getErrorMessage, request, type StorageResponse } from "./request.js";

/**
 * a folder of Google Drive. two ways to sign in:
 *
 * - with a Google account (`client_id`, `client_secret` of an OAuth client and the `refresh_token` of the consent, see
 *   routes/backend/backup.ts): hubsome only sees the files it made itself (scope `drive.file`) and keeps them in a folder
 *   of its own
 * - with a service account (`service_account_secret`, its key as json) and the id of a folder of a shared drive - a service
 *   account has no storage of its own
 */

const driveUrl = "https://www.googleapis.com/drive/v3/files";
const uploadUrl = "https://www.googleapis.com/upload/drive/v3/files";
const tokenUrl = "https://oauth2.googleapis.com/token";

export const googleScope = "https://www.googleapis.com/auth/drive.file";
const folderNameDefault = "hubsome backups";

const form = { "content-type": "application/x-www-form-urlencoded" };

async function requestToken(param: Record<string, string>): Promise<{ access_token: string; refresh_token?: string }> {
    const response = await request(tokenUrl, { method: "POST", headers: form, body: new URLSearchParams(param).toString() });
    if (response.status !== 200) {
        // the consent was taken back, or it ran out - an app of Google in testing keeps it for 7 days
        throw /invalid_grant/.test(response.body)
            ? "Google Drive is not connected anymore - connect it again"
            : `Google Drive ${getErrorMessage(response)}`;
    }
    return JSON.parse(response.body);
}

/** 
 * the address a user gives hubsome access at 
 */
export function getConsentUrl(option: { client_id: string; redirect_uri: string; state: string }): string {
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    for (const [key, value] of Object.entries({
        ...option,
        response_type: "code",
        scope: googleScope,
        // a refresh token, also when the consent was given before
        access_type: "offline",
        prompt: "consent"
    })) {
        url.searchParams.set(key, value);
    }
    return url.toString();
}

/** 
 * the refresh token of a consent, from the code Google sent the browser back with 
 */
export async function redeemConsent(option: { client_id: string; client_secret: string; redirect_uri: string; code: string }): Promise<string> {
    const { refresh_token: token } = await requestToken({ ...option, grant_type: "authorization_code" });
    if (!token) {
        throw "Google gave no lasting access - take the access of the app back in the Google account and connect it again";
    }
    return token;
}

async function getAccessToken(config: BackupTargetGoogleDrive["config"]): Promise<string> {
    if (config.service_account_secret) {
        let account: { client_email?: string; private_key?: string };
        try {
            account = JSON.parse(config.service_account_secret);
        } catch {
            throw "the key of the service account is no json";
        }
        if (!account.client_email || !account.private_key) {
            throw "the key of the service account has no client_email or private_key";
        }
        const now = Math.floor(Date.now() / 1000);
        const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
        const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
            iss: account.client_email,
            // a folder that was shared with it was not made by it
            scope: "https://www.googleapis.com/auth/drive",
            aud: tokenUrl,
            iat: now,
            exp: now + 3600
        })}`;
        const signature = crypto.createSign("RSA-SHA256").update(unsigned).sign(account.private_key, "base64url");
        return (await requestToken({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` })).access_token;
    }
    if (!config.client_id || !config.client_secret || !config.refresh_token) {
        throw "Google Drive is not connected yet";
    }
    return (await requestToken({
        client_id: config.client_id,
        client_secret: config.client_secret,
        refresh_token: config.refresh_token,
        grant_type: "refresh_token"
    })).access_token;
}

export function createGoogleDrive(config: BackupTargetGoogleDrive["config"]): BackupStorage {
    let token: Promise<string> | null = null;
    let folder: Promise<string> | null = null;

    async function call(method: string, url: string, option: { headers?: Record<string, string>; body?: string; file?: { path: string; size: number }; missing?: boolean } = {}): Promise<StorageResponse> {
        const { missing, ...rest } = option;
        const response = await request(url, {
            method,
            ...rest,
            headers: { authorization: `Bearer ${await (token ??= getAccessToken(config))}`, ...option.headers }
        });
        if (response.status >= 300 && !(missing && response.status === 404)) {
            throw `Google Drive ${getErrorMessage(response)}`;
        }
        return response;
    }

    /**
     * the folder of the setting, else the one hubsome made - created when it is not there (or in the trash)
     */
    async function getFolder(): Promise<string> {
        if (config.folder_id) {
            return config.folder_id;
        }
        const query = `name = '${folderNameDefault}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
        const found = JSON.parse((await call("GET", `${driveUrl}?${new URLSearchParams({ q: query, fields: "files(id)", pageSize: "1" })}`)).body) as { files?: { id: string }[] };
        if (found.files?.[0]) {
            return found.files[0].id;
        }
        const created = JSON.parse((await call("POST", driveUrl, {
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name: folderNameDefault, mimeType: "application/vnd.google-apps.folder" })
        })).body) as { id: string };
        return created.id;
    }

    return {
        async upload(file) {
            const started = await call("POST", `${uploadUrl}?uploadType=resumable&supportsAllDrives=true`, {
                headers: { "content-type": "application/json", "x-upload-content-length": String(file.size) },
                body: JSON.stringify({ name: file.name, parents: [await (folder ??= getFolder())] })
            });
            const location = started.headers.location;
            if (!location) {
                throw "Google Drive did not take the upload";
            }
            await call("PUT", location, { file });
        },
        async list() {
            const item: { id: string; name: string }[] = [];
            let page: string | null = null;
            do {
                const param = new URLSearchParams({
                    q: `'${await (folder ??= getFolder())}' in parents and trashed = false`,
                    fields: "nextPageToken,files(id,name)",
                    pageSize: "1000",
                    supportsAllDrives: "true",
                    includeItemsFromAllDrives: "true",
                    ...(page ? { pageToken: page } : {})
                });
                const result = JSON.parse((await call("GET", `${driveUrl}?${param}`)).body) as { files?: { id: string; name: string }[]; nextPageToken?: string };
                item.push(...(result.files ?? []));
                page = result.nextPageToken ?? null;
            } while (page);
            return item;
        },
        async remove(id) {
            // a file that is gone already is what was wanted
            await call("DELETE", `${driveUrl}/${encodeURIComponent(id)}?supportsAllDrives=true`, { missing: true });
        }
    };
}
