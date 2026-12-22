import type { Migration, Template } from "@src/types/index.js";

/** the html hubsome seeded the templates of the mails to members with, in English only */
const before: Record<string, string[]> = {
    signin: ["<h1>Your login link</h1>\n{{#with signin.url}}\n    Sign in with this link:\n    <a href=\"{{this}}\">{{this}}</a>\n{{/with}}\n"],
    signup: ["<h1>Complete your signup</h1>\n{{#with signup.url}}\n    Complete your signup with this link:\n    <a href=\"{{this}}\">{{this}}</a>\n{{/with}}\n"],
    password_reset: [""]
};

/**
 * the templates of the mails to members bring their German texts and the code to type in - only one nobody changed
 * (still the text it was created with) gets the new content
 */
export default {
    id: "2026-12-22-mail-template-language",
    description: "the unchanged mail templates signin, signup and password_reset get their texts in German too",
    mode: "auto",
    async run(client) {
        // loaded when it runs - the templates reach the whole app
        const { getDefault } = await import("@src/scripts/database/template/shared.js");
        for (const [code, contentBefore] of Object.entries(before)) {
            const { rows } = await client.query<{ uuid: string; content: { type: string; data: string }[] | null }>(
                "SELECT uuid, content FROM template WHERE code = $1 AND kind = 'email' AND type = 'view'",
                [code]
            );
            for (const row of rows) {
                const content = row.content ?? [];
                const html = content.filter(item => item.type === "html").map(item => String(item.data ?? "")).join("");
                if (content.some(item => item.type !== "html") || !contentBefore.some(item => item.trim() === html.trim())) {
                    continue;
                }
                const next = await getDefault("view", "email", code as Template["code"]);
                await client.query("UPDATE template SET content = $1 WHERE uuid = $2", [JSON.stringify(next.content), row.uuid]);
                console.log(`the mail template '${code}' was never changed - it brings its German texts now`);
            }
        }
    }
} satisfies Migration;
