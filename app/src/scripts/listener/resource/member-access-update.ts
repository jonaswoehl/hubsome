import type { Context, ListenerTarget, MemberAccess } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { runWithStatus } from "../shared.js";

type ListenerOptions = {
    /** the code of the resource - of hubsome or a custom one */
    code: string;
    /** true takes the rules of the admin back - those of the extension (or hubsome) hold again */
    clear?: boolean;
};

/**
 * parses json - a syntax error becomes a message the admin understands
 */
function parseJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch (error) {
        throw error instanceof SyntaxError ? `invalid JSON - ${error.message}` : error;
    }
}

/**
 * the text of the rules - the data of the json card of the editor (partial input/editor), whose field holds its cards.
 * an empty field means the editor did not start, which must not take the rules back
 */
function readRule(field: string): string {
    if (field.trim() === "") {
        throw "the editor of the rules is not ready - reload the page";
    }
    const cards = parseJson(field) as { type?: string; data?: string | null }[];
    if (!Array.isArray(cards)) {
        throw "the editor of the rules sent no cards";
    }
    return (cards.find(item => item.type === "json")?.data ?? "").trim();
}

/**
 * stores the member access rules an admin sets for a resource in the backend (hook `member_access/update`) - they win
 * over those of the extensions. `false` closes the resource to members. an empty field, or `clear`, takes them back
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, getValueFromTarget } = utility;
    await runWithStatus(utility, async function () {
        const raw = options.clear ? "" : readRule(String(getValueFromTarget("member_access", target, "string") ?? ""));
        const value = raw === "" ? null : parseJson(raw) as MemberAccess | false;
        await hook["member_access/update"](options.code, value, { created_by: session.getIssuer().uuid });
        return null;
    }, "Error while saving the member access: {error}", { refresh: false });
    // the page loads anew - its editors (the rules that hold, the own ones) would be left without their script by a
    // refresh, which does not run the scripts it brings
    client.reload();
}
