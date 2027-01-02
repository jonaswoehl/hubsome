import type { AiInstance, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { capabilityValid, purposeValid } from "@src/scripts/database/ai_instance/shared.js";

/**
 * what the edit page shows of the lists of an instance - which capabilities and purposes are ticked, the models to
 * choose from, the headers as text, the access and the budget of every user and what the instance was used for this
 * month. the helpers of the templates have no test whether a list holds a value
 */
export async function getInstanceEditView(uuid: unknown) {
    const aiInstance = typeof uuid === "string"
        ? (core.cache.core.get<AiInstance>("ai_instance") ?? []).find(item => item.uuid === uuid)
        : undefined;
    if (!aiInstance) {
        return null;
    }
    const userAll = core.cache.core.get<User>("user") ?? [];
    const getName = (user: User) => `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim() || user.email;
    let usage: { name: string; call: number; token: number }[] = [];
    try {
        usage = (await database.ai_instance.data.getUsageMonthlyByIssuer(aiInstance.uuid)).map(function (item) {
            const user = userAll.find(entry => entry.uuid === item.created_by);
            return { name: user ? getName(user) : (item.created_by ?? "–"), call: item.call, token: item.token };
        });
    } catch (error) {
        console.error(`[scripts/view/ai_instance] unable to read the usage of ${aiInstance.code}`, error);
    }
    const tokenTotal = usage.reduce((sum, item) => sum + item.token, 0);
    const modelAvailable = aiInstance.config.model_available ?? [];
    // a model the endpoint does not list is entered as text - the select then stands on its free text option
    const toModelChoice = (current: string | null) => ({
        option: modelAvailable.map(id => ({ id, selected: id === current })),
        custom: Boolean(current) && !modelAvailable.includes(current as string),
        none: !current
    });
    return {
        capability: capabilityValid.map(id => ({ id, checked: aiInstance.capability?.includes(id) ?? false })),
        purpose: purposeValid.map(item => ({ ...item, checked: aiInstance.purpose?.includes(item.id) ?? false })),
        header_text: Object.entries(aiInstance.config.header ?? {}).map(([key, value]) => `${key}: ${value}`).join("\n"),
        provider_option_text: aiInstance.config.provider_option ? JSON.stringify(aiInstance.config.provider_option, null, 2) : "",
        has_api_key: Boolean(aiInstance.api_key),
        model_listed: modelAvailable.length > 0,
        model_choice: toModelChoice(aiInstance.model),
        model_embedding_choice: toModelChoice(aiInstance.model_embedding),
        usage,
        usage_token: tokenTotal,
        usage_call: usage.reduce((sum, item) => sum + item.call, 0),
        usage_percent: aiInstance.budget_monthly ? Math.min(100, Math.round(tokenTotal / aiInstance.budget_monthly * 100)) : null,
        user_restrict: aiInstance.user_allowed !== null,
        user: userAll
            .map(user => ({
                uuid: user.uuid,
                name: getName(user),
                email: user.email,
                allowed: aiInstance.user_allowed?.includes(user.uuid) ?? false,
                budget: aiInstance.budget_user?.[user.uuid] ?? null
            }))
            .sort((a, b) => a.name.localeCompare(b.name))
    };
}
