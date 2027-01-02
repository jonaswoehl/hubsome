import type { AiInstance, Context, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/**
 * duplicates an ai instance, e.g. for a second model on the same server: the copy takes the settings, but not the key,
 * which has to be entered for the copy. it is neither active nor the default, so it is not used unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const aiInstance = core.cache.core.getResourceByKey<AiInstance>("ai_instance", "uuid", options.uuid);
        if (!aiInstance) {
            throw `ai instance with uuid ${options.uuid} not found`;
        }
        const instanceAll = core.cache.core.get<AiInstance>("ai_instance") ?? [];
        let code = `${aiInstance.code}_copy`.slice(0, 250);
        for (let index = 2; instanceAll.some(item => item.code === code); index++) {
            code = `${aiInstance.code}_copy_${index}`.slice(0, 250);
        }
        const name = locale.translate("{title} (Copy)", { title: aiInstance.name }).slice(0, 255);
        const { uuid: issuer } = session.getIssuer();
        await hook["ai_instance/create"]({
            type: aiInstance.type,
            code,
            name,
            description: aiInstance.description,
            base_url: aiInstance.base_url,
            api_key: null,
            model: aiInstance.model,
            model_embedding: aiInstance.model_embedding,
            system_prompt: aiInstance.system_prompt,
            temperature: aiInstance.temperature,
            max_output_tokens: aiInstance.max_output_tokens,
            context_window: aiInstance.context_window,
            timeout: aiInstance.timeout,
            capability: aiInstance.capability ? [...aiInstance.capability] : null,
            purpose: aiInstance.purpose ? [...aiInstance.purpose] : null,
            data_policy: aiInstance.data_policy,
            log_content: aiInstance.log_content,
            budget_monthly: aiInstance.budget_monthly,
            budget_user_monthly: aiInstance.budget_user_monthly,
            budget_user: aiInstance.budget_user ? { ...aiInstance.budget_user } : null,
            user_allowed: aiInstance.user_allowed ? [...aiInstance.user_allowed] : null,
            system_allowed: aiInstance.system_allowed,
            rate_limit: aiInstance.rate_limit,
            personal_data_allowed: aiInstance.personal_data_allowed,
            config: { ...aiInstance.config },
            default: false,
            active: false,
            created_by: issuer
        });
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("AI instance {name} duplicated as {copy}.", { name: aiInstance.name, copy: name })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the AI instance: {error}", { error })
        );
        throw error;
    }
}
