import type {
    AiCapability,
    AiInstance,
    AiInstanceUpdate,
    Context,
    ListenerTarget,
    ResourceUUID,
    User
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getInstanceEditView } from "@src/scripts/view/ai_instance.js";
import { capabilityValid, purposeValid } from "@src/scripts/database/ai_instance/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** the value of a field of the form - undefined if the form has none of the name (e.g. a section left out) */
function read(target: ListenerTarget[], name: string): ListenerTarget["value"] | undefined {
    return target.find(item => item.attributes.name === name)?.value;
}

function readText(target: ListenerTarget[], name: string): string | null {
    const value = read(target, name);
    return typeof value === "string" && value.trim() ? value.trim() : (typeof value === "number" ? String(value) : null);
}

/** the option of a model select that stands for no model */
const modelNone = "__none";

/**
 * a model: the one chosen in the select of the models of the endpoint, or the text field - where the select stands on
 * its free text option, or where there is no select as the endpoint listed no models
 */
function readModel(target: ListenerTarget[], name: string): string | null {
    const selected = read(target, `${name}_select`);
    if (typeof selected !== "string" || !selected) {
        return readText(target, name);
    }
    return selected === modelNone ? null : selected;
}

/** a whole number, null for an empty field */
function readInteger(target: ListenerTarget[], name: string): number | null {
    const value = read(target, name);
    if (value === null || value === undefined || value === "") {
        return null;
    }
    const number = Number(value);
    if (!Number.isFinite(number)) {
        throw `${name} has to be a number`;
    }
    return Math.round(number);
}

function readNumber(target: ListenerTarget[], name: string): number | null {
    const value = read(target, name);
    if (value === null || value === undefined || value === "") {
        return null;
    }
    const number = Number(String(value).replace(",", "."));
    if (!Number.isFinite(number)) {
        throw `${name} has to be a number`;
    }
    return number;
}

/** headers written one per line as `Name: value` */
function readHeader(target: ListenerTarget[]): Record<string, string> | null {
    const text = readText(target, "header");
    if (!text) {
        return null;
    }
    const header: Record<string, string> = {};
    for (const line of text.split(/\r?\n/)) {
        if (!line.trim()) {
            continue;
        }
        const index = line.indexOf(":");
        if (index <= 0) {
            throw `the header line "${line}" has no name - write it as Name: value`;
        }
        header[line.slice(0, index).trim()] = line.slice(index + 1).trim();
    }
    return Object.keys(header).length > 0 ? header : null;
}

/** a json object written as text, null for an empty field */
function readJsonObject(target: ListenerTarget[], name: string): Record<string, unknown> | null {
    const text = readText(target, name);
    if (!text) {
        return null;
    }
    let value: unknown;
    try {
        value = JSON.parse(text);
    } catch {
        throw `${name} is no valid json`;
    }
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw `${name} has to be a json object`;
    }
    return value as Record<string, unknown>;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const current = core.cache.core.getResourceByKey<AiInstance>("ai_instance", "uuid", uuid);
        if (!current) {
            throw `ai instance with uuid ${uuid} not found`;
        }
        const budgetUser: AiInstance["budget_user"] = {};
        for (const user of core.cache.core.get<User>("user") ?? []) {
            const value = read(target, `budget_user_${user.uuid}`);
            if (value === undefined) {
                // the user was added after the page was opened - their budget stays as it was
                if (current.budget_user[user.uuid] !== undefined) {
                    budgetUser[user.uuid] = current.budget_user[user.uuid] ?? null;
                }
                continue;
            }
            const budget = readInteger(target, `budget_user_${user.uuid}`);
            // an empty field follows the budget every user has
            if (budget !== null) {
                budgetUser[user.uuid] = budget;
            }
        }
        const aiInstanceData: AiInstanceUpdate = {
            uuid,
            type: getValueFromTarget("type", target, "string"),
            code: getValueFromTarget<string>("code", target, "string").trim(),
            name: getValueFromTarget<string>("name", target, "string").trim(),
            description: readText(target, "description"),
            base_url: readText(target, "base_url"),
            // the page never shows the key - an empty field keeps it, the toggle removes it
            api_key: read(target, "api_key_remove") === true
                ? null
                : (readText(target, "api_key") ?? current.api_key),
            model: readModel(target, "model"),
            model_embedding: readModel(target, "model_embedding"),
            capability: capabilityValid.filter(item => read(target, `capability_${item}`) === true) as AiCapability[],
            purpose: purposeValid.map(item => item.id).filter(item => read(target, `purpose_${item}`) === true),
            context_window: readInteger(target, "context_window"),
            max_output_tokens: readInteger(target, "max_output_tokens"),
            temperature: readNumber(target, "temperature"),
            system_prompt: readText(target, "system_prompt"),
            timeout: readInteger(target, "timeout") ?? 60,
            data_policy: read(target, "data_policy") === "external" ? "external" : "local",
            budget_monthly: readInteger(target, "budget_monthly"),
            budget_user_monthly: readInteger(target, "budget_user_monthly"),
            budget_user: budgetUser,
            rate_limit: readInteger(target, "rate_limit"),
            personal_data_allow: read(target, "personal_data_allow") === true,
            log_content: read(target, "log_content") === true,
            config: { ...current.config, header: readHeader(target), provider_option: readJsonObject(target, "provider_option") },
            default: read(target, "default") === true,
            active: read(target, "active") === true,
            updated_by
        };
        await hook["ai_instance/update"](aiInstanceData);
        // the lists of the page come from its route - a refresh renders with what the route once gave
        utility.setTempValue("ai_view", await getInstanceEditView(options.uuid));
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("AI instance {name} updated successfully.", { name: aiInstanceData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the AI instance: {error}", { error })
        );
        throw error;
    }
}
