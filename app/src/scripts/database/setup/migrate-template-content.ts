import type { EditorContent, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

type TemplateLegacyRow = {
    uuid: ResourceUUID;
    html: string | null;
    css: string | null;
    js: string | null;
};

try {
    await connection.query(
        "ALTER TABLE template ADD COLUMN IF NOT EXISTS content JSONB"
    );

    const { rows } = await connection.query<TemplateLegacyRow>(
        `SELECT uuid, html, css, js FROM template
         WHERE content IS NULL AND (html IS NOT NULL OR css IS NOT NULL OR js IS NOT NULL)`
    );

    for (const { uuid, html, css, js } of rows) {
        const content: EditorContent[] = [
            ...(html ? [{ type: "html" as const, data: html }] : []),
            ...(css ? [{ type: "css" as const, data: css }] : []),
            ...(js ? [{ type: "js" as const, data: js }] : [])
        ];
        await connection.query(
            "UPDATE template SET content = $1 WHERE uuid = $2",
            [JSON.stringify(content), uuid]
        );
    }

    console.log(`migrated ${rows.length} template row(s) to the content format`);
} catch (error) {
    console.trace(error);
}
