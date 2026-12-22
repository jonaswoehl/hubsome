import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { isTextAction, runText } from "@src/scripts/ai/feature/text.js";

import { getErrorMessage } from "@src/scripts/shared/status.js";
import { createTextSink } from "./shared.js";

type ListenerOptions = {
    /** the item whose saved content the actions on the content read (teaser, summary, tags) */
    resource?: string | null;
    uuid?: ResourceUUID | null;
};

const outputSelector = "#overlay-ai-text textarea[name=ai_output]";

/**
 * the writing assistant: works on the text entered or on the saved content of the item, the answer
 * appears in the result field as the model writes it. nothing is saved - the person copies what they want
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, locale } = utility;
    const read = (name: string) => {
        const value = target.find(item => item.attributes.name === name)?.value;
        return typeof value === "string" ? value : "";
    };
    const sink = createTextSink(client, outputSelector);
    try {
        const action = read("ai_action");
        if (!isTextAction(action)) {
            throw `unknown action ${action}`;
        }
        client.setValue(outputSelector, "");
        client.execute("setBusy", "#overlay-ai-text", true);
        client.execute("toggleLoadingOverlay", true);
        const result = await runText(
            action,
            {
                text: read("ai_input"),
                instruction: read("ai_instruction"),
                resource: options.resource || null,
                uuid: options.uuid || null
            },
            { created_by: session.getIssuer().uuid, on_text: sink.write }
        );
        sink.flush();
        // the whole answer once more - without the thoughts some models write first
        client.setValue(outputSelector, result);
        client.execute("setBusy", "#overlay-ai-text", false);
        client.execute("toggleLoadingOverlay", false);
    } catch (error) {
        sink.flush();
        client.execute("setBusy", "#overlay-ai-text", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("The AI could not write the text: {error}", { error: getErrorMessage(error) })
        );
        throw error;
    }
}
