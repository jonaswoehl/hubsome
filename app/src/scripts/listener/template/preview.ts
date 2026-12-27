import type { Context, ListenerTarget, ResourceUUID, Template } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getTemplatePreviewSites, getTemplatePreviewUrl, isTemplatePartial, setTemplatePreview, toTemplateDraft } from "@src/scripts/template/preview.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

/**
 * the content of the editor of a template changed (or its view opened) - it is kept for the preview of this session,
 * cleaned as it would be saved, nothing is saved. the preview then loads its address, which renders the draft with the
 * example data - a partial of the website on the page it is used on (see `template/preview`)
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, getValueFromTarget, locale } = utility;
    try {
        const template = core.cache.core.getResourceByKey<Template>("template", "uuid", options.uuid);
        if (!template) {
            throw `can not find template with uuid ${options.uuid}`;
        }
        setTemplatePreview(session.id, template.uuid, toTemplateDraft(
            template,
            getValueFromTarget<string | null>("content", target, "string"),
            getValueFromTarget<boolean | null>("inline_css", target, "boolean")
        ));
        client.execute("updateContentPreview", isTemplatePartial(template)
            ? getTemplatePreviewSites(template)[0]?.url ?? null
            : getTemplatePreviewUrl(template.uuid));
    } catch (error) {
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the preview: {error}", { error })
        );
    }
}
