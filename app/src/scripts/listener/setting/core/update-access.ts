import type {
    Context,
    ListenerTarget,
    SettingCoreAccessPrivatePasswordDataset,
    SettingCoreAccessSignupDomainDataset,
    SettingCoreAccessSignupDomainMode,
    SettingCoreAccessSignupMode
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

const signupModeValid: SettingCoreAccessSignupMode[] = [
    "disabled",
    "approval",
    "direct"
];

const signupDomainModeValid: SettingCoreAccessSignupDomainMode[] = [
    "include",
    "exclude"
];

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const accessData = new database.setting.core.access.Init();
        class PrivatePasswordDataset implements SettingCoreAccessPrivatePasswordDataset {
            value: string;
            description: string | null;
            constructor(value: string) {
                this.value = value;
                this.description = null;
            }
        }
        class SignupDomainDataset implements SettingCoreAccessSignupDomainDataset {
            value: string;
            description: string | null;
            constructor(value: string) {
                this.value = value;
                this.description = null;
            }
        }
        let tmpPasswordDataset = new PrivatePasswordDataset("");
        let tmpDomainDataset = new SignupDomainDataset("");
        accessData.private.password = [];
        accessData.frontend.member.signup.domain.list = [];
        for (const item of target) {
            switch (item.attributes.name) {
                case "frontend_member":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    accessData.frontend.member.active = item.value;
                    break;
                case "frontend_member_signup_mode":
                    if (!signupModeValid.includes(item.value as SettingCoreAccessSignupMode)) {
                        throw ""
                    }
                    accessData.frontend.member.signup.mode =
                        item.value as SettingCoreAccessSignupMode;
                    break;
                case "frontend_member_signup_domain_mode":
                    if (!signupDomainModeValid.includes(item.value as SettingCoreAccessSignupDomainMode)) {
                        throw ""
                    }
                    accessData.frontend.member.signup.domain.mode =
                        item.value as SettingCoreAccessSignupDomainMode;
                    break;
                case "frontend_member_signup_domain_subdomain":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    accessData.frontend.member.signup.domain.subdomain = item.value;
                    break;
                case "frontend_member_signup_block_subaddressing":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    accessData.frontend.member.signup.block_subaddressing = item.value;
                    break;
                case "frontend_member_signup_block_role_address":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    accessData.frontend.member.signup.block_role_address = item.value;
                    break;
                case "frontend_member_mail_welcome":
                case "frontend_member_mail_activated":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    accessData.frontend.member.mail![item.attributes.name === "frontend_member_mail_welcome" ? "welcome" : "activated"] = item.value;
                    break;
                case "frontend_member_mail_notify":
                    accessData.frontend.member.mail!.notify = typeof item.value === "string" && item.value.trim() ? item.value.trim() : null;
                    break;
                case "signup_domain_value":
                    if (typeof item.value !== "string") {
                        break;
                    }
                    // stored the way it is compared later, so a pasted "@Example.COM/" does not quietly become a rule that never matches anything
                    tmpDomainDataset.value = item.value
                        .trim()
                        .toLowerCase()
                        .replace(/^@/, "")
                        .replace(/^\.+/, "")
                        .replace(/\/.*$/, "");
                    break;
                case "signup_domain_description":
                    if (item.value !== null && typeof item.value !== "string") {
                        throw ""
                    }
                    tmpDomainDataset.description = item.value;
                    // a row whose domain was left empty is dropped rather than stored
                    // under `include` an empty entry would be a rule that can never match
                    // under `exclude` one that blocks nothing
                    if (tmpDomainDataset.value) {
                        accessData.frontend.member.signup.domain.list.push({
                            value: tmpDomainDataset.value,
                            description: tmpDomainDataset.description
                        });
                    }
                    tmpDomainDataset = new SignupDomainDataset("");
                    break;
                case "backend_user":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    accessData.backend.user.active = item.value;
                    break;
                case "private_active":
                    if (typeof item.value !== "boolean") {
                        throw ""
                    }
                    accessData.private.active = item.value;
                    break;
                case "private_password_value":
                    if (typeof item.value !== "string") {
                        break;
                    }
                    tmpPasswordDataset.value = item.value;
                    break;
                case "private_password_description":
                    if (item.value !== null && typeof item.value !== "string") {
                        throw ""
                    }
                    tmpPasswordDataset.description = item.value;
                    accessData.private.password.push({
                        value: tmpPasswordDataset.value,
                        description: tmpPasswordDataset.description
                    });
                    tmpPasswordDataset = new PrivatePasswordDataset("");
                    break;
            }
        }
        await hook["setting/core/update-access"](accessData, updated_by);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Settings updated successfully.")
        );
    } catch (error) {
        throw error;
    }
}
