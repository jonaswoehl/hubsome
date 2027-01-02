import type { Migration } from "@src/types/index.js";

import templateContent from "./2026-09-25-template-content.js";
import secretKeyring from "./2026-11-19-secret-keyring.js";
import continentEnglish from "./2026-12-20-continent-english.js";
import pageSignupDefault from "./2026-12-20-page-signup-default.js";
import mailTemplateLanguage from "./2026-12-22-mail-template-language.js";
import roleAdministrator from "./2026-12-22-role-administrator.js";
import backupNotifyUser from "./2026-12-23-backup-notify-user.js";
import jobTableName from "./2026-12-30-job-table-name.js";
import aiInstanceEmpty from "./2027-01-02-ai-instance-empty.js";

/**
 * the migrations of hubsome, in the order they run - one file each, `<yyyy-mm-dd>-<name>.ts`, the id the name of the
 * file (tests/migration.test.ts checks both). see scripts/database/setup/migrate.ts for when they run
 */
export const migrationAll: Migration[] = [
    templateContent,
    secretKeyring,
    continentEnglish,
    pageSignupDefault,
    mailTemplateLanguage,
    roleAdministrator,
    backupNotifyUser,
    jobTableName,
    aiInstanceEmpty
];

/**
 * the newest migration that was deleted, or null while none was - an update is only possible from a version that ran
 * it. to clean up (e.g. with a major version): delete the files up to a migration and set its id here. a database
 * that did not run it refuses the start, a new one counts as having run every migration up to it
 */
export const migrationFloor: string | null = null;
