import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import { toPlainText } from "@src/scripts/search/rank.js";

export const scope: HelperScope = "shared";

/** the words an adult reads in a minute, the default of the option `words_per_minute` */
const wordsPerMinuteDefault = 200;

/**
 * the minutes it takes to read a text - its markup and handlebars expressions left out, rounded up, at least 1 for a
 * text with a word. null for an empty one, so that a block skips it (`with` renders a 0)
 * usage: {{readingTime html}}, {{readingTime html words_per_minute=180}},
 * {{#with (readingTime html) as |minutes|}}{{minutes}} min read{{/with}}
 */
export default function (value: unknown, options: HelperOptions<{ words_per_minute?: number }>): number | null {
    const text = toPlainText(value);
    if (!text) {
        return null;
    }
    const wordsPerMinuteCustom = Number(options?.hash?.words_per_minute);
    const words = text.split(" ").length;
    return Math.max(1, Math.ceil(words / (wordsPerMinuteCustom > 0 ? wordsPerMinuteCustom : wordsPerMinuteDefault)));
}
