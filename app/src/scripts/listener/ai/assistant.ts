import type { Context, ListenerTarget } from "@src/types/index.js";

import { answerPlan, resetAssistant, sendToAssistant } from "@src/scripts/ai/assistant.js";
import { getAssistantView } from "@src/scripts/view/ai.js";

import { getErrorMessage } from "@src/scripts/shared/status.js";
import { createTextSink } from "./shared.js";

type ListenerOptions = {
    action: "send" | "confirm" | "decline" | "reset";
};

const liveSelector = "#ai-assistant-live";

/**
 * the assistant of the backend: `send` hands it an instruction, `confirm` and `decline`
 * answer the plan of changes it shows, `reset` starts a new conversation. its answer appears as it is written, the
 * conversation is rendered anew once it is complete
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, locale, setTempValue } = utility;
    const { uuid: userUuid } = session.getIssuer();
    const refresh = async function () {
        // the conversation comes from the route of the page - a refresh renders with what the route once gave
        setTempValue("ai_assistant", getAssistantView(userUuid));
        await client.refresh("#ai-assistant");
        client.execute("scrollToEnd", "#ai-assistant-log");
    };
    const sink = createTextSink(client, liveSelector);
    try {
        switch (options.action) {
            case "reset":
                resetAssistant(userUuid);
                await refresh();
                return;
            case "send": {
                const value = target.find(item => item.attributes.name === "ai_instruction")?.value;
                const text = typeof value === "string" ? value : "";
                client.setValue("#ai-assistant-form textarea[name=ai_instruction]", "");
                client.execute("setBusy", "#ai-assistant", true);
                client.execute("toggleLoadingOverlay", true);
                client.execute("appendInputValue", "#ai-assistant-pending", text, true);
                await sendToAssistant(userUuid, text, sink.write);
                break;
            }
            case "confirm":
            case "decline":
                client.execute("setBusy", "#ai-assistant", true);
                client.execute("toggleLoadingOverlay", true);
                await answerPlan(userUuid, options.action === "confirm", sink.write);
                break;
            default:
                throw `unknown action ${options.action}`;
        }
        sink.flush();
        await refresh();
        client.execute("setBusy", "#ai-assistant", false);
        client.execute("toggleLoadingOverlay", false);
    } catch (error) {
        sink.flush();
        await refresh().catch(() => undefined);
        client.execute("setBusy", "#ai-assistant", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("AI: {error}", { error: getErrorMessage(error) })
        );
        throw error;
    }
}
