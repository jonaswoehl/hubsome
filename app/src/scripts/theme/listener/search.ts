import type { Context, ListenerTarget, SessionData } from "@src/types/index.js";

import * as config from "@src/config.js";
import { fold, getExcerpt, getTerms, highlight, toPlainText } from "@src/scripts/search/rank.js";
import { validSearchCharacter } from "@src/scripts/shared/regex.js";

/**
 * the text an excerpt is taken of: the first one with a word of the query, else the first one there is
 */
function getSource(entry: Record<string, any>, query: string): string {
    const text = ["html", "excerpt_html", "description_html", "meta_description", "description"].map(key => toPlainText(entry[key])).filter(Boolean);
    const terms = getTerms(query);
    return text.find(item => terms.some(term => fold(item).includes(term))) ?? text.at(-1) ?? "";
}

const resourceDefault = ["page", "post", "article"];

/**
 * searches the website for what the visitor may read (hook `search/frontend`) - the input `query`, or with
 * `option-query` a fixed one. `option-resource` names what is searched (comma separated, by default `page,post,article`),
 * `option-limit` how many results are shown (by default `config.search.result_limit`). sets the temporary value `search_result`:
 *
 * `{ query, total, item: [{ resource, title, title_html, url, excerpt_html }] }`, the best first - the words of the query are
 * marked with `<mark>` in the `_html` ones, everything else is escaped. an empty query sets null. refreshes
 * `option-refresh` (a selector), by default the whole page
 */
export default async function (
    target: ListenerTarget[],
    options: { query?: string; resource?: string; limit?: number | string; refresh?: string },
    context: SessionData,
    utility: Context
) {
    const { client, hook, session, setTempValue } = utility;
    const input = (Array.isArray(target) ? target : [target]).find(item => item?.attributes?.name === "query");
    const query = String(options.query ?? input?.value ?? "").trim().slice(0, config.search.query_max);
    let result: { query: string; total: number; item: Record<string, unknown>[] } | null = null;
    if (validSearchCharacter.test(query)) {
        const resource = options.resource
            ? options.resource.split(",").map(item => item.trim()).filter(Boolean)
            : resourceDefault;
        // the lists of the session - for a member with what their policies open
        const found = await hook["search/frontend"](session.id, query, { resource, core: true });
        const item = Object.entries(found as Record<string, Record<string, any>[]>)
            .flatMap(([code, items]) => items.map(entry => ({ code, entry, score: Number(entry._score ?? 0) })))
            // an article without a page of its own leads nowhere
            .filter(({ entry }) => entry.url)
            .sort((a, b) => b.score - a.score);
        result = {
            query,
            total: item.length,
            item: item.slice(0, Number(options.limit) || config.search.result_limit).map(function ({ code, entry }) {
                const title = toPlainText(entry.title ?? entry.name ?? entry.display_name ?? "");
                return {
                    resource: code,
                    title,
                    title_html: highlight(title, query),
                    url: entry.url,
                    excerpt_html: getExcerpt(getSource(entry, query), query, config.search.excerpt_length)
                };
            })
        };
    }
    setTempValue("search_result", result);
    await client.refresh(options.refresh);
}
