import type { EditorContent, Migration, ResourceUUID } from "@src/types/index.js";

type TemplateLegacyRow = {
    uuid: ResourceUUID;
    html: string | null;
    css: string | null;
    js: string | null;
};

/**
 * the templates from before the editor of the content kept their markup, styles and script in the columns `html`, `css`
 * and `js` - they move into `content`, the format of the editor. a template that has content already is left as it is
 */
export default {
    id: "2026-09-25-template-content",
    description: "the html, css and js of the templates move into the content of the editor",
    mode: "manual",
    async run(client) {
        const legacy = await client.query(
            "SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'template' AND column_name = 'html'"
        );
        if (!legacy.rowCount) {
            console.log("the templates have no columns of the former format - nothing to migrate");
            return;
        }
        await client.query("ALTER TABLE template ADD COLUMN IF NOT EXISTS content JSONB");
        const { rows } = await client.query<TemplateLegacyRow>(
            `SELECT uuid, html, css, js FROM template
             WHERE content IS NULL AND (html IS NOT NULL OR css IS NOT NULL OR js IS NOT NULL)`
        );
        for (const { uuid, html, css, js } of rows) {
            const content: EditorContent[] = [
                ...(html ? [{ type: "html" as const, data: html }] : []),
                ...(css ? [{ type: "css" as const, data: css }] : []),
                ...(js ? [{ type: "js" as const, data: js }] : [])
            ];
            await client.query("UPDATE template SET content = $1 WHERE uuid = $2", [JSON.stringify(content), uuid]);
        }
        console.log(`migrated ${rows.length} template row(s) to the content format`);
    }
} satisfies Migration;
