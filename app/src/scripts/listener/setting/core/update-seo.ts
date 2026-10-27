import type { Context, ListenerTarget, RobotRule } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const seoData = new database.setting.core.seo.Init();
        seoData.robots.rules = [];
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
    } catch (error) { }
}
