import type { Migration } from "@src/types/index.js";

/**
 * the page `signup` is a page of hubsome since the setup creates it (`database/page/setup`). an instance from before
 * may have one its theme created (`page/initialize`) - it is kept with its content and only becomes a page of hubsome
 * (`default`), which can neither be deleted nor restricted
 */
export default {
    id: "2026-12-20-page-signup-default",
    description: "the page signup a theme created becomes a page of hubsome",
    mode: "auto",
    async run(client) {
        const result = await client.query(
            `UPDATE page SET "default" = true, restricted = false WHERE slug = 'signup' AND ("default" IS NOT TRUE OR restricted IS TRUE)`
        );
        if (result.rowCount) {
            console.log("the page 'signup' is a page of hubsome now, kept as it is");
        }
    }
} satisfies Migration;
