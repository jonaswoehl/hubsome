import type { Migration } from "@src/types/index.js";

/**
 * who is told about a failed backup (`setting.core.backup.notify`) are users now, by their uuid - before, it was one
 * email address. the users with that address take its place; an address no user has is dropped, as only users can be
 * told now.
 *
 * only while `notify` is an address, so it can run again: a backup restored from before this change brings the
 * address back
 */
export default {
    id: "2026-12-23-backup-notify-user",
    description: "the address that is told about a failed backup becomes the users with that address",
    mode: "auto",
    async run(client) {
        const { rows } = await client.query<{ notify: unknown }>(
            "SELECT data->'notify' AS notify FROM setting WHERE kind = 'core' AND type = 'backup'"
        );
        const notify = rows[0]?.notify;
        if (!rows[0] || notify === null || Array.isArray(notify)) {
            return;
        }
        const email = typeof notify === "string" ? notify.trim() : "";
        const user = email
            ? (await client.query<{ uuid: string }>('SELECT uuid FROM "user" WHERE lower(email) = lower($1) ORDER BY created_at', [email])).rows.map(row => row.uuid)
            : [];
        await client.query(
            "UPDATE setting SET data = jsonb_set(data, '{notify}', $1::jsonb) WHERE kind = 'core' AND type = 'backup'",
            [JSON.stringify(user.length > 0 ? user : null)]
        );
        if (email && user.length === 0) {
            console.log("no user has the address that was told about a failed backup - choose the users in the backup plan");
        }
    }
} satisfies Migration;
