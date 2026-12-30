import type { Context, ListenerTarget } from "@src/types/index.js";

import { getSeoView } from "@src/scripts/view/ai.js";

/**
 * shows the seo page anew once one of its background jobs changed - with `selector` a part of it only, so what stands
 * in the fields of the suggestions stays
 */
export default async function (target: ListenerTarget[], options: { selector?: string }, utility: Context) {
    const { client, session, setTempValue } = utility;
    setTempValue("ai_seo", await getSeoView(session.getIssuer().uuid));
    await client.refresh(options.selector);
}
