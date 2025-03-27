import { Init, RobotsRule } from "../../../database/setting/core/seo.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const seoData = new Init();
        seoData.robots.rules = [];
        let robotsRule;
        for (const item of target) {
            switch (item.attributes.name) {
                case "robots_rule_user_agent":
                    robotsRule = new RobotsRule();
                    robotsRule.user_agent = item.value;
                    break;
                case "robots_rule_allow":
                    robotsRule.allow = item.value
                        ? item.value.split(", ")
                        : null;
                    break;
                case "robots_rule_disallow":
                    robotsRule.disallow = item.value
                        ? item.value.split(", ")
                        : null;
                    seoData.robots.rules.push(robotsRule);
                    robotsRule = null;
                    break;
            }
        }
        await hook["setting/core/update-seo"](seoData, updated_by);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            "Einstellungen erfolgreich aktualisiert."
        );
    } catch (error) {}
}
