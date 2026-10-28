import type { Context, ListenerTarget, RobotRule } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

type ListenerOptions = {
    /** the part of the settings the form edits */
    section?: "robots" | "ai";
};

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        // the stored settings, completed by the defaults - a form only changes its own part
        const seoDefault = new database.setting.core.seo.Init();
        const seoStored = await database.setting.core.seo.get();
        const seoData = {
            ...seoDefault,
            ...seoStored,
            ai: {
                llms: { ...seoDefault.ai.llms, ...seoStored.ai?.llms },
                catalog: { ...seoDefault.ai.catalog, ...seoStored.ai?.catalog }
            }
        };
        if (options.section === "ai") {
            const summary = getValueFromTarget<string>("ai_llms_summary", target, "string").trim();
            seoData.ai = {
                llms: {
                    active: getValueFromTarget<boolean>("ai_llms_active", target, "boolean"),
                    summary: summary || null
                },
                catalog: {
                    active: getValueFromTarget<boolean>("ai_catalog_active", target, "boolean"),
                    mcp: getValueFromTarget<boolean>("ai_catalog_mcp", target, "boolean")
                }
            };
            await hook["setting/core/update-seo"](seoData, updated_by);
            await client.refresh();
            client.execute("toggleLoadingOverlay", false);
            client.execute(
                "displayStatusOverlay",
                "#overlay-status-success",
                locale.translate("Settings updated successfully.")
            );
            return;
        }
        seoData.robots = { rules: [] };
        let robotsRule: RobotRule = new database.setting.core.seo.RobotsRule();
        for (const item of target) {
            switch (item.attributes.name) {
                case "robots_rule_user_agent":
                    if (typeof item.value !== "string") {
                        throw ""
                    }
                    robotsRule = new database.setting.core.seo.RobotsRule();
                    robotsRule.user_agent = item.value;
                    break;
                case "robots_rule_allow":
                    if (typeof item.value !== "string") {
                        throw ""
                    }
                    robotsRule.allow = item.value
                        ? item.value.split(", ")
                        : null;
                    break;
                case "robots_rule_disallow":
                    if (typeof item.value !== "string") {
                        throw ""
                    }
                    robotsRule.disallow = item.value
                        ? item.value.split(", ")
                        : null;
                    seoData.robots.rules.push(robotsRule!);
                    robotsRule = new database.setting.core.seo.RobotsRule();
                    break;
            }
        }
        await hook["setting/core/update-seo"](seoData, updated_by);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Settings updated successfully.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the settings: {error}", { error })
        );
    }
}
