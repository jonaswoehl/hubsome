import type { Migration } from "@src/types/index.js";

/**
 * whether a role is an administrator is a flag of its own (`role.administrator`) - before, a role with the component
 * `setting` was one. those roles and the role of the setup (`default`) stay administrators.
 *
 * only while no role is an administrator yet: there always is one once the flag exists (the last one can not lose it),
 * so a backup restored from after this change keeps its roles as they are - a limited role with `setting` and some of
 * `setting_*` must not become an administrator. a backup from before it brings roles without the flag back
 */
export default {
    id: "2026-12-22-role-administrator",
    description: "the roles with the component setting and the role of the setup become administrators",
    mode: "auto",
    async run(client) {
        const result = await client.query(
            `UPDATE role SET administrator = true
             WHERE NOT EXISTS (SELECT 1 FROM role WHERE administrator IS TRUE) AND ("default" IS TRUE OR uuid IN (
                 SELECT link.source_resource_uuid FROM resource_has_resource link
                 JOIN component ON component.uuid = link.target_resource_uuid
                 WHERE link.source_resource = 'role' AND link.target_resource = 'component' AND component.code = 'setting'
             ))`
        );
        if (result.rowCount) {
            console.log(`${result.rowCount} role(s) are administrators now`);
        }
    }
} satisfies Migration;
