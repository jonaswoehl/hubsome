import type { Article, Page, Post, ResourceUUID, Tag } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { toEditorHtml } from "@src/scripts/shared/editor.js";
import { htmlToMarkdown } from "@src/scripts/shared/convert.js";

import { stream } from "../service.js";
import { getDefaultLocale } from "./seo.js";

/** the saved content handed to the ai is cut to this many characters */
const contentLength = 16000;

/** what the writing assistant does with a text - the instruction the model gets */
export const textAction: Record<string, { name: string; instruction: string; source: "text" | "content" }> = {
    write: {
        name: "Write from notes",
        instruction: "Write a text for a website from these notes. Keep to what the notes say, do not invent facts.",
        source: "text"
    },
    shorten: {
        name: "Shorten",
        instruction: "Shorten this text to about half its length. Keep the key statements and the tone.",
        source: "text"
    },
    rephrase: {
        name: "Rephrase",
        instruction: "Rephrase this text so it reads more clearly and fluently. Keep its meaning and roughly its length.",
        source: "text"
    },
    tone: {
        name: "Change the tone",
        instruction: "Rewrite this text in the tone named below. Keep its meaning and roughly its length.",
        source: "text"
    },
    teaser: {
        name: "Teaser from the content",
        instruction: "Write a teaser of two to three sentences for this content, which makes people want to read it. Nothing the content does not say.",
        source: "content"
    },
    summary: {
        name: "Summary of the content",
        instruction: "Summarize this content in a short paragraph.",
        source: "content"
    },
    tags: {
        name: "Suggest tags",
        instruction: "Pick the tags from the list below that fit this content best, at most five, the best fit first. Answer with their names only, one per line. Suggest up to two new tags marked with (new) only if none of the list fits.",
        source: "content"
    }
};

export function isTextAction(action: string): boolean {
    return Object.hasOwn(textAction, action);
}

async function getContent(resource: string, uuid: ResourceUUID): Promise<string> {
    const item = (core.cache.core.get<Page | Post | Article>(resource) ?? []).find(entry => entry.uuid === uuid) as
        | (Record<string, any> & { uuid: string })
        | undefined;
    if (!item) {
        throw `${resource} with uuid ${uuid} not found`;
    }
    const html = await toEditorHtml(item.content ?? item.description ?? null).catch(() => null);
    const markdown = html ? htmlToMarkdown(html).trim() : "";
    return [`Title: ${item.title ?? item.name ?? ""}`, "", markdown || "(no text content)"].join("\n").slice(0, contentLength);
}

/**
 * the writing assistant of the backend: writes, shortens or rephrases a text, or makes a teaser, a summary or
 * suggestions for tags from the saved content of an item. the answer is streamed (`on_text`) and returned as a whole -
 * nothing is saved, the person takes over what they want
 */
export async function runText(
    action: string,
    input: {
        /** the text to work on - for the actions on a text */
        text?: string | null;
        /** further wishes, e.g. the tone or the audience */
        instruction?: string | null;
        /** the item whose saved content the actions on the content read */
        resource?: string | null;
        uuid?: ResourceUUID | null;
    },
    option: { created_by?: ResourceUUID | null; on_text?: (delta: string) => void } = {}
): Promise<string> {
    const definition = textAction[action];
    if (!definition) {
        throw `unknown action ${action}`;
    }
    let source = input.text?.trim() ?? "";
    if (definition.source === "content" && !source) {
        if (!input.resource || !input.uuid) {
            throw "enter a text - there is no saved content to read here";
        }
        source = await getContent(input.resource, input.uuid);
    }
    if (!source) {
        throw "enter the text to work on";
    }
    const part = [definition.instruction];
    if (input.instruction?.trim()) {
        part.push(`Further wishes: ${input.instruction.trim()}`);
    }
    if (action === "tags") {
        const tag = (core.cache.core.get<Tag>("tag") ?? []).map(item => item.name).filter(Boolean);
        part.push(`Tags to pick from: ${tag.length > 0 ? tag.join(", ") : "(none yet)"}`);
    }
    part.push("Answer with the result only - no introduction, no explanation, no quotation marks around it. Use markdown only if the text does.");
    const result = await stream(
        [
            { role: "system", content: part.join("\n") },
            { role: "user", content: source }
        ],
        {
            purpose: "content",
            locale: getDefaultLocale(),
            ...(option.created_by ? { created_by: option.created_by } : {}),
            ...(option.on_text ? { on_text: option.on_text } : {})
        }
    );
    return (result.message.content ?? "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}
