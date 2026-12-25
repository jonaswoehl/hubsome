import type { BackupTargetGoogleDrive, HTTPRequest, HTTPResponse, Setting, User } from "@src/types/index.js";

import crypto from "node:crypto";
import express from "express";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { getNextDue } from "@src/scripts/backup/schedule.js";
import { getConsentUrl, redeemConsent } from "@src/scripts/backup/storage/google-drive.js";
import { decrypt } from "@src/scripts/shared/password.js";
import { getSessionSecret } from "@src/scripts/shared/secret.js";
import { getRootUrl } from "@src/scripts/route/root-url.js";

const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/backup/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/backup/edit", {});
});

// the plan of the backups hubsome makes on its own, and where they are copied to
router.get("/plan", function (req, res) {
    const plan = core.cache.core.get<Setting>("setting").core.backup;
    res.render("site/backup/plan", {
        backup_next: plan.active ? getNextDue(plan.schedule) : null,
        backup_notify: (core.cache.core.get<User>("user") ?? []).filter(item => plan.notify?.includes(item.uuid)),
        backup_google: { redirect_uri: getRedirectUri(), result: typeof req.query.google === "string" ? req.query.google.slice(0, 300) : null }
    });
});

/** 
 * the address Google sends the browser back to - registered with the OAuth client 
 */
function getRedirectUri(): string {
    const { link } = core.cache.core.get<Setting>("setting").core;
    return `${getRootUrl()}/${link.backend.namespace}/backup/google/callback`;
}

/** 
 * proves that the browser that comes back from Google is the one that was sent there, and for which target 
 */
function getState(targetUuid: string, sessionId: string): string {
    return `${targetUuid}.${crypto.createHmac("sha256", getSessionSecret()[0] ?? "").update(`backup-google:${targetUuid}:${sessionId}`).digest("base64url")}`;
}

function getTarget(uuid: string): BackupTargetGoogleDrive | null {
    const target = core.cache.core.get<Setting>("setting").core.backup.target?.find(item => item.uuid === uuid);
    return target?.type === "google_drive" ? target : null;
}

function redirectToPlan(res: HTTPResponse, result: string): void {
    const { namespace } = core.cache.core.get<Setting>("setting").core.link.backend;
    res.redirect(`/${namespace}/backup/plan?google=${encodeURIComponent(result)}`);
}

router.get("/google/connect", function (req: HTTPRequest, res: HTTPResponse) {
    const target = getTarget(String(req.query.target ?? ""));
    if (!target?.config.client_id || !target.config.client_secret) {
        return redirectToPlan(res, "client_missing");
    }
    res.redirect(getConsentUrl({ client_id: target.config.client_id, redirect_uri: getRedirectUri(), state: getState(target.uuid, req.sessionID) }));
});

router.get("/google/callback", async function (req: HTTPRequest, res: HTTPResponse) {
    const state = String(req.query.state ?? "");
    const uuid = state.split(".")[0] ?? "";
    const expected = Buffer.from(getState(uuid, req.sessionID));
    const given = Buffer.from(state);
    const target = getTarget(uuid);
    if (!target || given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
        return redirectToPlan(res, "state_invalid");
    }
    if (typeof req.query.code !== "string") {
        // the user said no
        return redirectToPlan(res, "denied");
    }
    try {
        const token = await redeemConsent({
            client_id: target.config.client_id ?? "",
            client_secret: decrypt(target.config.client_secret ?? ""),
            redirect_uri: getRedirectUri(),
            code: req.query.code
        });
        const all = core.cache.core.get<Setting>("setting").core.backup.target ?? [];
        await hook["setting/core/update-backup"](
            { target: all.map(item => (item.uuid === uuid ? { ...item, config: { ...item.config, refresh_token: token } } : item)) },
            req.session.user?.uuid ?? null
        );
        return redirectToPlan(res, "connected");
    } catch (error) {
        console.error("[backup] Google Drive could not be connected", error);
        return redirectToPlan(res, typeof error === "string" ? error : "failed");
    }
});

export default router;
