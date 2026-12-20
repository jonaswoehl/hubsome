import type { Context, ListenerTarget } from "@src/types/index.js";

import { setThemePreview } from "@src/scripts/theme/option-context.js";
import { getOptionValue } from "./update-config.js";

/**
 * the form of the options changed - its values are kept for the preview of this session, nothing is saved. the preview
 * then loads its page again
 */
export default async function (target: ListenerTarget[], options: Record<string, never>, utility: Context) {
    const { client, session } = utility;
    setThemePreview(session.id, getOptionValue(target));
    client.execute("updateThemePreview");
}
