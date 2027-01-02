import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import {
    answerPlan,
    createAssistantChat,
    deleteAssistantChat,
    duplicateAssistantChat,
    renameAssistantChat,
    sendToAssistant
} from "@src/scripts/ai/assistant.js";
import { getAssistantView } from "@src/scripts/view/ai.js";

import { getErrorMessage } from "@src/scripts/shared/status.js";
import { createTextSink } from "./shared.js";

type ListenerOptions = {
    action: "send" | "confirm" | "decline" | "edit" | "branch" | "rename" | "duplicate" | "delete";
    /** the conversation the page shows - none for a new one */
    chat?: ResourceUUID | null;
    /** the version of the conversation the page shows, for `confirm`, `decline`, `edit` and `branch` */
    version?: number;
    /** the message of the conversation to `edit` or `branch` at */
    message?: number;
    /** the conversation of the history to `rename`, `duplicate` or `delete` */
    uuid?: ResourceUUID;
};

const liveSelector = "#ai-assistant-live";

/**
 * the assistant of the backend: `send` hands it an instruction - without a conversation it starts one -, `confirm` and
 * `decline` answer the plan of changes it shows. its answer appears as it is written, the conversation is rendered anew
 * once it is complete. `edit` writes an instruction anew and goes on from there, `branch` copies the conversation up to an
 * answer. `rename`, `duplicate` and `delete` act on a conversation of the history
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, locale, setTempValue } = utility;
    const { uuid: userUuid } = session.getIssuer();
    let chatUuid = options.chat || null;
    const getValue = function (name: string): string {
        const value = target.find(item => item.attributes.name === name)?.value;
        return typeof value === "string" ? value : "";
    };
    const refresh = async function () {
        // the conversation comes from the route of the page - a refresh renders with what the route once gave
        setTempValue("ai_assistant", await getAssistantView(userUuid, chatUuid));
        await client.refresh("#ai-assistant");
        await client.refresh("#ai-assistant-history");
        client.execute("scrollToEnd", "#ai-assistant-log");
    };
    const setBusy = function (busy: boolean) {
        client.execute("setBusy", "#ai-assistant", busy);
        client.execute("toggleLoadingOverlay", busy);
    };
    const sink = createTextSink(client, liveSelector);
    try {
        switch (options.action) {
            case "send": {
                const text = getValue("ai_instruction");
                setBusy(true);
                if (!chatUuid) {
                    chatUuid = await createAssistantChat(userUuid, text);
                    // the address leads back to the conversation from now on
                    client.setParam("chat", chatUuid);
                }
                client.setValue("#ai-assistant-form textarea[name=ai_instruction]", "");
                client.execute("appendInputValue", "#ai-assistant-pending", text, true);
                // the standard is an empty value, and the only one where the page shows no choice
                await sendToAssistant(userUuid, chatUuid, text, sink.write, null, getValue("ai_instance") || null);
                break;
            }
            case "confirm":
            case "decline":
                if (!chatUuid) {
                    throw "there is no plan to confirm";
                }
                setBusy(true);
                await answerPlan(userUuid, chatUuid, Number(options.version), options.action === "confirm", sink.write);
                break;
            case "edit": {
                if (!chatUuid) {
                    throw "this conversation does not exist any more";
                }
                const text = getValue("ai_instruction_edit");
                client.execute("toggleOverlay", ".overlay-static:popover-open", false);
                setBusy(true);
                // hides the instruction and what follows until the conversation is rendered anew
                client.addClass(`#ai-assistant-entry-${Number(options.message)}`, "cut");
                client.execute("appendInputValue", "#ai-assistant-pending", text, true);
                await sendToAssistant(userUuid, chatUuid, text, sink.write, { version: Number(options.version), message: Number(options.message) });
                break;
            }
            case "branch":
                if (!chatUuid) {
                    throw "this conversation does not exist any more";
                }
                chatUuid = await duplicateAssistantChat(
                    userUuid,
                    chatUuid,
                    title => locale.translate("{title} (Copy)", { title }),
                    { version: Number(options.version), message: Number(options.message) }
                );
                client.setParam("chat", chatUuid);
                break;
            case "rename":
                await renameAssistantChat(userUuid, options.uuid!, getValue("title"));
                client.execute("toggleOverlay", ".overlay-static:popover-open", false);
                break;
            case "duplicate":
                chatUuid = await duplicateAssistantChat(userUuid, options.uuid!, title => locale.translate("{title} (Copy)", { title }));
                client.setParam("chat", chatUuid);
                break;
            case "delete":
                await deleteAssistantChat(userUuid, options.uuid!);
                client.execute("toggleOverlay", ".overlay-confirm:popover-open", false);
                if (chatUuid === options.uuid) {
                    chatUuid = null;
                    client.deleteParam("chat");
                }
                break;
            default:
                throw `unknown action ${options.action}`;
        }
        sink.flush();
        await refresh();
        setBusy(false);
    } catch (error) {
        sink.flush();
        await refresh().catch(() => undefined);
        setBusy(false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("AI: {error}", { error: getErrorMessage(error) })
        );
        throw error;
    }
}
