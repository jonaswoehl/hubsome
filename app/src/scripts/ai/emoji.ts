import { getEditorCardIcon } from "@src/scripts/editor/style.js";

/**
 * the emojis models like to structure their answers with, as icons of the backend. any other emoji stays as it is - it
 * may be part of what the answer quotes, e.g. the title of a page
 */
const iconByEmoji: Record<string, { icon: string; kind?: "success" | "error" | "warning" }> = {
    "✅": { icon: "check", kind: "success" },
    "☑": { icon: "check", kind: "success" },
    "✔": { icon: "check", kind: "success" },
    "✓": { icon: "check", kind: "success" },
    "❌": { icon: "close", kind: "error" },
    "✖": { icon: "close", kind: "error" },
    "✗": { icon: "close", kind: "error" },
    "⚠": { icon: "error", kind: "warning" },
    "❗": { icon: "error", kind: "warning" },
    "❓": { icon: "help" },
    "ℹ": { icon: "info" },
    "💡": { icon: "info" },
    "📝": { icon: "edit" },
    "✏": { icon: "edit" },
    "🗑": { icon: "delete" },
    "🔍": { icon: "search" },
    "🔎": { icon: "search" },
    "🔗": { icon: "link" },
    "🔒": { icon: "lock" },
    "📄": { icon: "article" },
    "🖼": { icon: "image" },
    "🏷": { icon: "tag" },
    "⭐": { icon: "star" },
    "🚀": { icon: "auto-awesome" },
    "✨": { icon: "auto-awesome" },
    "🎉": { icon: "auto-awesome" }
};

/** an emoji of the list, with the sign that asks for its colored form */
const emojiPattern = new RegExp(`(${Object.keys(iconByEmoji).join("|")})\\uFE0F?`, "gu");

/**
 * replaces the emojis in the text of an html by icons - not in its tags and not in code, which is shown as it is. the
 * emoji stays as the label for screen readers
 */
export function replaceEmoji(html: string): string {
    let code = 0;
    return html.split(/(<[^>]*>)/).map(function (part) {
        if (part.startsWith("<")) {
            const tag = part.match(/^<(\/?)(?:code|pre)\b/i);
            if (tag) {
                code += tag[1] ? -1 : 1;
            }
            return part;
        }
        return code > 0 ? part : part.replace(emojiPattern, function (match, emoji: string) {
            const { icon, kind } = iconByEmoji[emoji]!;
            const markup = getEditorCardIcon(icon)?.trim();
            return markup ? `<span class="ai-icon${kind ? ` ${kind}` : ""}" role="img" aria-label="${emoji}">${markup}</span>` : match;
        });
    }).join("");
}
