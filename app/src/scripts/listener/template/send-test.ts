import type { Context, ListenerTarget, ResourceUUID, Template, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { toTemplateDraft } from "@src/scripts/template/preview.js";
import { sendTemplateTest } from "@src/scripts/template/test.js";
import { runWithStatus } from "../shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

/**
 * sends the test email of a template (see `template/test`) - with the content of the editor, saved or not, to the
 * users of the multi select `test_recipient` (their uuids, as it keeps them), one who is switched off is left out. the
 * view is not rendered anew, so what is not saved stays
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { getValueFromTarget, locale } = utility;
    await runWithStatus(utility, async function () {
        const template = core.cache.core.getResourceByKey<Template>("template", "uuid", options.uuid);
        if (!template) {
            throw `can not find template with uuid ${options.uuid}`;
        }
        const uuid = (getValueFromTarget<string | null>("test_recipient", target, "string") ?? "").split(",").filter(Boolean);
        const recipient = (core.cache.core.get<User>("user") ?? []).filter(item => item.active && uuid.includes(item.uuid)).map(item => item.email);
        if (!recipient.length) {
            throw "no active user chosen for the test";
        }
        const draft = toTemplateDraft(
            template,
            getValueFromTarget<string | null>("content", target, "string"),
            getValueFromTarget<boolean | null>("inline_css", target, "boolean")
        );
        await sendTemplateTest(template, draft, recipient, (term, value) => locale.translate(term, value));
        return locale.translate("The test email was sent to {email}.", { email: recipient.join(", ") });
    }, "Error while sending the test email: {error}", { refresh: false });
}
