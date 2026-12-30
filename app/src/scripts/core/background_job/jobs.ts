import type { BackupInsert, ResourceIdentifier, ResourceUUID } from "@types";
import type { SeoTaskResult } from "@src/scripts/ai/feature/seo-audit.js";

import { suggestSeo } from "@src/scripts/ai/feature/seo.js";
import { getTargetLanguage, getTranslationTask, refreshTranslation, translateTask } from "@src/scripts/ai/feature/translate.js";
import core from "@src/scripts/core/index.js";
import { laneAi, registerCoreBackgroundJob } from "@src/scripts/core/background_job/registry.js";
import { takeUpload, type UploadInput } from "@src/scripts/file/upload.js";
import hook from "@src/scripts/hook/index.js";
import { refreshImport } from "@src/scripts/hook/import/resource/create.js";
import { importRow } from "@src/scripts/hook/import/resource/row.js";
import { importQueue } from "@src/scripts/hook/import/resource/validate.js";

/**
 * the background jobs of hubsome, started by the listeners of the backend - see
 * core/background_job/registry.ts. what they are started with was checked by the listener
 */

export type SeoTask = Pick<SeoTaskResult, "resource" | "uuid">;

export type ImportInput = { 
    resource: ResourceIdentifier; 
    import_uuid: string 
};

/**
 * registers them - on startup, once
 */
export function registerCoreBackgroundJobAll(): void {
    registerCoreBackgroundJob<{ locale: string }, ResourceUUID[]>({
        code: "translate",
        label: "Translate everything missing",
        detail: ({ locale }) => getTargetLanguage(locale).target.language,
        lane: laneAi,
        attempts: 2,
        tasks: ({ locale }) => getTranslationTask(locale),
        run: (term, { input, created_by, signal }) => translateTask(term, input.locale, { created_by, signal }),
        flush: refreshTranslation
    });
    registerCoreBackgroundJob<{ task: SeoTask[] }, SeoTask>({
        code: "seo-suggest",
        label: "SEO suggestions",
        lane: laneAi,
        attempts: 2,
        tasks: ({ task }) => task,
        run: async ({ resource, uuid }, { created_by, signal }): Promise<SeoTaskResult> => {
            const { meta_title, meta_description } = await suggestSeo(resource, uuid, { created_by, signal });
            return { resource, uuid, meta_title, meta_description };
        }
    });
    registerCoreBackgroundJob<ImportInput, Record<string, any>>({
        code: "import",
        label: "Import",
        detail: ({ resource }) => resource,
        lane: "import",
        tasks: ({ import_uuid }) => {
            const found = importQueue.get(import_uuid);
            if (!found) {
                throw `uuid ${import_uuid} not found in import queue`;
            }
            return found.data;
        },
        run: (row, { input, created_by }) => importRow(row, input.resource, created_by),
        flush: ({ resource }) => refreshImport(resource)
    });
    registerCoreBackgroundJob<Pick<BackupInsert, "name">>({
        code: "backup",
        label: "Create a backup",
        detail: ({ name }) => name || null,
        lane: "backup",
        run: async (_task, { input, created_by }) => {
            await hook["backup/create"]({ name: input.name, created_by: created_by ?? "core", file_uuid: "" } as BackupInsert);
        }
    });
    registerCoreBackgroundJob({
        code: "backup-plan",
        label: "Make a backup by the plan",
        lane: "backup",
        run: async (_task, { created_by }) => {
            const run = await hook["backup/run"]({ created_by });
            if (run?.status === "error") {
                throw run.error ?? "";
            }
        }
    });
    registerCoreBackgroundJob<{ resource: ResourceIdentifier }>({
        code: "cache",
        label: "Rebuild the cache",
        detail: ({ resource }) => resource,
        lane: "cache",
        run: async (_task, { input }) => {
            await core.cache.core.initializeResource(input.resource);
            await core.cache.session.rebuild();
        }
    });
    registerCoreBackgroundJob<UploadInput>({
        code: "upload",
        label: "Process an upload",
        detail: ({ name }) => name,
        lane: "upload",
        silent: true,
        run: (_task, { input }) => takeUpload(input)
    });
}
