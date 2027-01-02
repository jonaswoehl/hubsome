import type { Migration } from "@src/types/index.js";

/**
 * an ai instance without a capability, a purpose or a budget of a user holds null there now - before, it was an empty
 * list or an empty object.
 *
 * `user_allowed` is left out: its empty list is a restriction to no user at all, null would open the instance to everyone
 */
export default {
    id: "2027-01-02-ai-instance-empty",
    description: "the empty capabilities, purposes and budgets of the users of an ai instance become null",
    mode: "auto",
    async run(client) {
        for (const column of ["capability", "purpose", "budget_user"]) {
            await client.query(`UPDATE ai_instance SET ${column} = NULL WHERE ${column} IN ('[]'::jsonb, '{}'::jsonb, 'null'::jsonb)`);
        }
    }
} satisfies Migration;
