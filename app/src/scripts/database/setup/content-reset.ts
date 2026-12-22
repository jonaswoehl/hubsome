/**
 * resets the content directory to the state of the repository - run after `npm run database:recreate`, so the files
 * match the new database again: the uploaded files and media, the installed themes, the temporary files and the debug
 * output are deleted. kept are the README.md files, the default theme (inserted with the database), the backups, the
 * certificates and the keys of content/secret
 */

import fs from "fs/promises";
import path from "path";

import * as config from "@src/config.js";
import { confirm } from "@src/scripts/database/setup/prompt.js";

// the theme the database is created with (see the insert of src/scripts/database/file/setup.ts)
const themesKept = ["default-theme"];
const filesKept = ["README.md"];

/**
 * the entries of a directory that are deleted - none if the directory does not exist
 */
async function getEntries(directory: string, kept: string[]): Promise<string[]> {
    try {
        const entries = await fs.readdir(directory);
        return entries
            .filter(entry => !kept.includes(entry))
            .map(entry => path.join(directory, entry));
    } catch (error) {
        if ((error as { code?: string })?.code === "ENOENT") {
            return [];
        }
        throw error;
    }
}

/**
 * asks before anything is deleted
 */
async function confirmDeletion(entries: string[]): Promise<boolean> {
    if (process.stdin.isTTY) {
        for (const entry of entries) {
            console.log(`  ${path.relative(process.cwd(), entry)}`);
        }
    }
    return await confirm(
        `these ${entries.length} entries of the content directory will be deleted. continue?`,
        "not resetting the content directory: confirmation requires an interactive terminal"
    );
}

const entries = [
    ...(await getEntries(config.app.file.path_absolute, filesKept)),
    ...(await getEntries(config.app.media.path_absolute, filesKept)),
    ...(await getEntries(config.app.theme.path_absolute, [...filesKept, ...themesKept])),
    ...(await getEntries(config.app.temporary.path_absolute, filesKept)),
    ...(await getEntries(config.app.debug.path_absolute, filesKept))
];

if (!entries.length) {
    console.log("the content directory is already reset");
    process.exit(0);
}

if (!(await confirmDeletion(entries))) {
    console.log("cancelled - nothing was deleted");
    process.exit(0);
}

for (const entry of entries) {
    await fs.rm(entry, { recursive: true, force: true });
}
console.log(`content directory reset - ${entries.length} entries deleted`);
process.exit(0);
