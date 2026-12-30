import type { FileInsert, FileMedia, FileReplace, BackgroundJob, ResourceUUID } from "@src/types/index.js";

import fs from "node:fs/promises";
import path from "node:path";

import * as config from "@src/config.js";
import { startBackgroundJob, waitForBackgroundJob } from "@src/scripts/core/background_job/runner.js";
import { backgroundJobRetention } from "@src/scripts/core/background_job/shared.js";
import hook from "@src/scripts/hook/index.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";

/**
 * what follows on the transfer of a file from the browser - the versions of an image, unpacking a theme - as a
 * background job: once the file is here, it is taken in also when its page was left. until then it lies in the
 * directory of the temporary files, which the instances share
 */

type MultiMediaData = Parameters<typeof hook["field/multi-media/create"]>[1];
type MediaOption = Parameters<typeof hook["file/media/create-file"]>[2];

/** what is to be done with a file, by its kind */
export type Upload =
    | { kind: "file"; data: FileInsert }
    | { kind: "media"; data: FileMedia; option?: MediaOption }
    | { kind: "multi_media"; data: MultiMediaData }
    | { kind: "replace"; data: FileReplace }
    | { kind: "theme"; data: { created_by: ResourceUUID } };

export type UploadInput = Upload & {
    /** the name the file had in the browser */
    name: string;
    /** the name of the file it lies in */
    file: string;
};

const getDirectory = () => path.join(config.app.temporary.path_absolute, "upload");

/**
 * hands a file on to the background job and waits until it is taken in - gives the background job, whose error the
 * backend shows on its own
 */
export async function processUpload(buffer: Buffer, name: string, upload: Upload, createdBy: ResourceUUID): Promise<BackgroundJob | null> {
    const file = createUuid();
    await fs.mkdir(getDirectory(), { recursive: true });
    await fs.writeFile(path.join(getDirectory(), file), buffer);
    const { uuid } = await startBackgroundJob<UploadInput>(null, "upload", { ...upload, name, file }, { created_by: createdBy });
    return await waitForBackgroundJob(uuid);
}

export const isUploaded = (backgroundJob: BackgroundJob | null): boolean => backgroundJob?.status === "done";

/**
 * the task of the background job: takes the file in - gives the uuid of a file of the file browser. it stays for
 * another try if that fails
 */
export async function takeUpload(input: UploadInput): Promise<ResourceUUID | null> {
    const pathFile = path.join(getDirectory(), path.basename(input.file));
    const buffer = await fs.readFile(pathFile);
    let uuid: ResourceUUID | null = null;
    switch (input.kind) {
        case "file":
            uuid = (await hook["file/file/create-file"](buffer, input.data)).uuid;
            break;
        case "media":
            await hook["file/media/create-file"](buffer, input.data, input.option);
            break;
        case "multi_media":
            await hook["field/multi-media/create"](buffer, input.data);
            break;
        case "replace":
            await hook["file/shared/replace"](buffer, input.data);
            break;
        case "theme":
            await hook["file/theme/create"](buffer, input.data.created_by);
            break;
    }
    await fs.rm(pathFile, { force: true });
    return uuid;
}

/**
 * deletes the files whose background job is gone - they were left for another try
 */
export async function sweepUpload(): Promise<void> {
    const before = Date.now() - backgroundJobRetention * 24 * 60 * 60 * 1000;
    for (const name of await fs.readdir(getDirectory()).catch(() => [])) {
        const pathFile = path.join(getDirectory(), name);
        if ((await fs.stat(pathFile)).mtimeMs < before) {
            await fs.rm(pathFile, { force: true });
        }
    }
}
