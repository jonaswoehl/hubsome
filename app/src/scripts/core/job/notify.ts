import type { JobRun, JobRunView, ResourceUUID, SessionConnection, SessionId } from "@types";

import { announceJob, onJobAnnounced } from "@src/scripts/core/cluster/sync.js";
import { findJob } from "@src/scripts/core/job/registry.js";
import { checkJob, getJobRun, listJobRun, onJobChange } from "@src/scripts/core/job/runner.js";
import { jobStatusOpen } from "@src/scripts/database/job_run/data.js";
import { getBackendLocale, translate, type BackendLocale } from "@src/scripts/locale/backend.js";
import * as clientPage from "@src/scripts/session/client-page.js";
import { getIssuer } from "@src/scripts/session/registry.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";
import { clientSocket } from "@src/scripts/socket/connection.js";

/**
 * tells the open pages of the backend how far the jobs of their user are (`window.updateJob` of main.ts) - in every tab and on
 * whichever page. a page that is loaded or connects again asks for them itself (`job/active` of socket/backend.ts)
 */

/** the progress of a job is told once in this time, in ms - a change of its status at once */
const progressInterval = 1000;

const told = new Map<ResourceUUID, { 
    status: JobRun["status"]; 
    at: number; 
    timer: NodeJS.Timeout | null 
}>();

/**
 * a job as the backend shows it, in the language of the page
 */
export function toJobRunView(run: JobRun, locale: BackendLocale): JobRunView {
    return {
        uuid: run.uuid,
        extension: run.extension,
        code: run.code,
        // an extension names its jobs itself
        label: run.extension === null ? translate(run.label, locale) : run.label,
        detail: run.detail,
        status: run.status,
        total: run.total,
        done: run.done,
        failed: run.failed,
        error: run.error ? translate(run.error, locale) : null,
        silent: run.extension === null && findJob(null, run.code)?.definition.silent === true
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

function send(run: JobRun): void {
    if (!run.created_by) {
        return;
    }
    for (const [clientUuid, page] of clientPage.getConnected("backend")) {
        if (getUserUuid(page.session_id) !== run.created_by) {
            continue;
        }
        try {
            clientSocket.get(clientUuid)?.emit("@hubsome/client/execute", {
                status: "success",
                uuid: createUuid(),
                data: { method: "updateJob", data: [toJobRunView(run, getPageLocale(page.connection))] }
            });
        } catch {
            // it was closed just now
        }
    }
}

/**
 * tells a change - what follows within the interval is told at its end, as it is then
 */
function tell(run: JobRun): void {
    const last = told.get(run.uuid);
    if (last?.timer) {
        clearTimeout(last.timer);
    }
    const wait = last && last.status === run.status ? last.at + progressInterval - Date.now() : 0;
    if (wait > 0) {
        last!.timer = setTimeout(() => tell(run), wait);
        return;
    }
    if (["done", "failed", "cancelled"].includes(run.status)) {
        told.delete(run.uuid);
    } else {
        told.set(run.uuid, { status: run.status, at: Date.now(), timer: null });
    }
    send(run);
    announceJob(run.uuid);
}

/**
 * the jobs of a user that did not end - for a page that was just loaded
 */
export async function getActive(userUuid: ResourceUUID, locale: BackendLocale): Promise<JobRunView[]> {
    return (await listJobRun({ created_by: userUuid, status: jobStatusOpen })).map(run => toJobRunView(run, locale));
}

let started = false;

export function startNotify(): void {
    if (started) {
        return;
    }
    started = true;
    onJobChange(tell);
    onJobAnnounced(uuid => {
        void checkJob(uuid).then(() => getJobRun(uuid)).then(run => run && send(run)).catch(() => {});
    });
}
