import type { Context, ListenerTarget, RobotRule } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

type ListenerOptions = {
    /** the part of the settings the form edits */
    section?: "robots" | "ai" | "feed";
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
        if (options.section === "feed") {
            seoData.feed = { active: getValueFromTarget<boolean>("feed_active", target, "boolean") };
            await hook["setting/core/update-seo"](seoData, updated_by);
            await client.refresh();
            client.execute("toggleLoadingOverlay", false);
            client.execute("displayStatusOverlay", "#overlay-status-success", locale.translate("Settings updated successfully."));
            return;
        }
        // bound, as the helpers below take it on their own
        const translate: Context["locale"]["translate"] = (term, value, translation) => locale.translate(term, value, translation);
        seoData.robots = { rules: [] };
        let robotsRule: RobotRule = new database.setting.core.seo.RobotsRule();
        for (const item of target) {
            switch (item.attributes.name) {
                case "robots_rule_user_agent":
                    if (typeof item.value !== "string") {
                        throw ""
                    }
                    robotsRule = new database.setting.core.seo.RobotsRule();
                    robotsRule.user_agent = getUserAgent(item.value, translate);
                    break;
                case "robots_rule_allow":
                    if (typeof item.value !== "string") {
                        throw ""
                    }
                    robotsRule.allow = getPath(item.value, translate);
                    break;
                case "robots_rule_disallow":
                    if (typeof item.value !== "string") {
                        throw ""
                    }
                    robotsRule.disallow = getPath(item.value, translate);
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

/**
 * the robot type of a rule - `*` or the product token a crawler announces itself with (RFC 9309: letters, `_` and `-`,
 * digits and `.` tolerated as some crawlers use them). anything else, e.g. a line break, could add directives of its
 * own to robots.txt
 */
function getUserAgent(value: string, translate: Context["locale"]["translate"]): string {
    const userAgent = value.trim();
    if (!userAgent) {
        throw translate("Every rule needs a robot type - * for every crawler.");
    }
    if (userAgent !== "*" && !/^[A-Za-z0-9_.-]+$/.test(userAgent)) {
        throw translate("The robot type {value} is invalid - letters, digits, - and _ only, or * for every crawler.", { value: userAgent });
    }
    return userAgent;
}

/**
 * the paths of a rule, separated by commas - null for none. a path holds no whitespace (a line break would add
 * directives of its own to robots.txt)
 */
function getPath(value: string, translate: Context["locale"]["translate"]): string[] | null {
    const path = value.split(",").map(item => item.trim()).filter(Boolean);
    const invalid = path.find(item => /\s/.test(item));
    if (invalid) {
        throw translate("The path {value} is invalid - a path holds no spaces.", { value: invalid });
    }
    return path.length > 0 ? path : null;
}
