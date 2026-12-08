import type { Context, Cookie, ListenerTarget, SessionCache } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getOffered } from "@src/scripts/database/cookie/shared.js";
import { getChosenCookie, type ConsentMode } from "@src/scripts/theme/consent-banner.js";

/**
 * saves a choice of the cookie banner for the session (`cookie/consent`) and loads the page again - the scripts the
 * visitor consented to now are written by the server and run only with a new page. the option `mode` is `all`,
 * `necessary` or `selection` (the default: the checked checkboxes of the target), see `getChosenCookie`
 *
 * `{{on "click" "@hubsome/cookie/consent" option-mode="all"}}`
 */
export default async function (
    target: ListenerTarget[] | null,
    options: Record<string, any> | null,
    context: SessionCache,
    utility: Context
): Promise<void> {
    const { client, hook, session } = utility;
    const mode: ConsentMode = options?.mode ?? "selection";
    const cookieOffered = getOffered(core.cache.core.get<Cookie>("cookie")).map(item => item.uuid);
    await hook["cookie/consent"](session.id, getChosenCookie(mode, target, cookieOffered));
    client.reload();
}
