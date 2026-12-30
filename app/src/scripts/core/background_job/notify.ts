import type { BackgroundJob, BackgroundJobView, ResourceUUID, SessionConnection, SessionId } from "@types";

import { announceBackgroundJob, onBackgroundJobAnnounced } from "@src/scripts/core/cluster/sync.js";
import { findBackgroundJobEntry } from "@src/scripts/core/background_job/registry.js";
import { checkBackgroundJob, getBackgroundJob, listBackgroundJob, onBackgroundJobChange } from "@src/scripts/core/background_job/runner.js";
import { backgroundJobStatusOpen } from "@src/scripts/database/background_job/data.js";
import { getBackendLocale, translate, type BackendLocale } from "@src/scripts/locale/backend.js";
import * as clientPage from "@src/scripts/session/client-page.js";
import { getIssuer } from "@src/scripts/session/registry.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";
import { clientSocket } from "@src/scripts/socket/connection.js";

/**
 * tells the open pages of the backend how far the background jobs of their user are (`window.updateBackgroundJob` of
 * main.ts) - in every tab and on whichever page. a page that is loaded or connects again asks for them itself
 * (`background_job/active` of socket/backend.ts)
 */

/** the progress of a background job is told once in this time, in ms - a change of its status at once */
const progressInterval = 1000;

const told = new Map<ResourceUUID, { 
    status: BackgroundJob["status"]; 
    at: number; 
    timer: NodeJS.Timeout | null 
}>();

/**
 * a background job as the backend shows it, in the language of the page
 */
export function toBackgroundJobView(backgroundJob: BackgroundJob, locale: BackendLocale): BackgroundJobView {
    return {
        uuid: backgroundJob.uuid,
        extension: backgroundJob.extension,
        code: backgroundJob.code,
        // an extension names its background jobs itself
        label: backgroundJob.extension === null ? translate(backgroundJob.label, locale) : backgroundJob.label,
        detail: backgroundJob.detail,
        status: backgroundJob.status,
        total: backgroundJob.total,
        done: backgroundJob.done,
        failed: backgroundJob.failed,
        error: backgroundJob.error ? translate(backgroundJob.error, locale) : null,
        silent: backgroundJob.extension === null && findBackgroundJobEntry(null, backgroundJob.code)?.definition.silent === true
    };
}

/**
 * the language of a page of the backend
 */
export function getPageLocale(connection: SessionConnection): BackendLocale {
    return getBackendLocale(null, connection.request.locale_backend);
}

/**
 * the user of a session of the backend
 */
function getUserUuid(sessionId: SessionId): ResourceUUID | null {
    const issuer = getIssuer(sessionId, "backend");
    return issuer?.resource === "user" ? issuer.uuid : null;
}

function send(backgroundJob: BackgroundJob): void {
    if (!backgroundJob.created_by) {
        return;
    }
    for (const [clientUuid, page] of clientPage.getConnected("backend")) {
        if (getUserUuid(page.session_id) !== backgroundJob.created_by) {
            continue;
        }
        try {
            clientSocket.get(clientUuid)?.emit("@hubsome/client/execute", {
                status: "success",
                uuid: createUuid(),
                data: { method: "updateBackgroundJob", data: [toBackgroundJobView(backgroundJob, getPageLocale(page.connection))] }
            });
        } catch {
            // it was closed just now
        }
    }
}

/**
 * tells a change - what follows within the interval is told at its end, as it is then
 */
function tell(backgroundJob: BackgroundJob): void {
    const last = told.get(backgroundJob.uuid);
    if (last?.timer) {
        clearTimeout(last.timer);
    }
    const wait = last && last.status === backgroundJob.status ? last.at + progressInterval - Date.now() : 0;
    if (wait > 0) {
        last!.timer = setTimeout(() => tell(backgroundJob), wait);
        return;
    }
    if (["done", "failed", "cancelled"].includes(backgroundJob.status)) {
        told.delete(backgroundJob.uuid);
    } else {
        told.set(backgroundJob.uuid, { status: backgroundJob.status, at: Date.now(), timer: null });
    }
    send(backgroundJob);
    announceBackgroundJob(backgroundJob.uuid);
}

/**
 * the background jobs of a user that did not end - for a page that was just loaded
 */
export async function getActive(userUuid: ResourceUUID, locale: BackendLocale): Promise<BackgroundJobView[]> {
    return (await listBackgroundJob({ created_by: userUuid, status: backgroundJobStatusOpen })).map(backgroundJob => toBackgroundJobView(backgroundJob, locale));
}

let started = false;

export function startNotify(): void {
    if (started) {
        return;
    }
    started = true;
    onBackgroundJobChange(tell);
    onBackgroundJobAnnounced(uuid => {
        void checkBackgroundJob(uuid).then(() => getBackgroundJob(uuid)).then(backgroundJob => backgroundJob && send(backgroundJob)).catch(() => {});
    });
}
