import type { Context, ListenerTarget, MemberUpdate, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import { validateSlug } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
    resource_alias?: ResourceIdentifier;
}

/**
 * the inputs of the form this listener reads by name. everything else the form submits is treated as
 * a custom field of the resource, so the two credential controls have to be named here as well -
 * they are handled separately below and are no fields
 */
const inputHandled = [
    "first_name",
    "last_name",
    "email",
    "business_uuid",
    "gender_uuid",
    "slug",
    "page_uuid",
    "sitemap_exclude",
    "active",
    "password",
    "password_remove"
];

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid, resource_alias } = options;
        const memberData: MemberUpdate = {
            uuid,
            first_name: getValueFromTarget("first_name", target, "string"),
            last_name: getValueFromTarget("last_name", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            // the empty option of the select assigns no business
            business_uuid: getValueFromTarget<string | null>("business_uuid", target, "string") || null,
            gender_uuid: getValueFromTarget("gender_uuid", target, "string"),
            slug: getValueFromTarget("slug", target, "string"),
            page_uuid: getValueFromTarget("page_uuid", target, "string"),
            sitemap_exclude: getValueFromTarget("sitemap_exclude", target, "boolean"),
            active: getValueFromTarget("active", target, "boolean"),
            updated_by
        };
        for (const item of target) {
            if (!item.attributes.name) {
                continue
            }
            if (inputHandled.includes(item.attributes.name)) {
                continue
            }
            if (!memberData.field) {
                memberData.field = []
            }
            memberData.field.push({
                code: item.attributes.name,
                value: item.value
            })
        }
        validateSlug(memberData.slug, resource_alias ?? "member", { uuid, optional: true });
        await hook["member/update"](memberData, resource_alias);

        const passwordRemove = findValue(target, "password_remove") === true;
        const passwordNew = (() => {
            const value = findValue(target, "password");
            return typeof value === "string" && value.length > 0 ? value : null;
        })();
        if (passwordRemove || passwordNew) {
            await hook["shared/update-password"](
                resource_alias ?? "member",
                uuid,
                passwordRemove ? null : passwordNew
            );
        }

        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Member {first_name} {last_name} updated successfully.", { first_name: memberData.first_name, last_name: memberData.last_name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the member: {error}", { error })
        );
        throw error;
    }
}

/**
 * the value of an input that may not be part of the form at all - unlike `getValueFromTarget`, which
 * throws for one it can not find. the remove checkbox is only rendered when there is a password
 */
function findValue(target: ListenerTarget[], name: string): ListenerTarget["value"] | undefined {
    return target.find(item => item.attributes.name === name)?.value;
}
