import type { Context, MemberTemplate, MemberUpdate, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import { getEmailCopy } from "@src/scripts/listener/shared.js";

type ListenerOptions = {
    uuid: ResourceUUID;
    /** in case the member belongs to a custom resource based on the member template */
    resource_alias?: ResourceIdentifier;
};

/**
 * duplicates a member (or an item of a custom resource based on the member template), e.g. from the resource list:
 * the email is unique, so the copy gets the address with the addition "+copy" (see listener/shared) and the slug with the
 * addition "-copy" - along with the name, the business, the gender and the values of the fields (except unique ones).
 * the password and the second factor are not copied, they belong to the person of the original. the copy is inactive,
 * so it can not sign in unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    const resourceAlias = options.resource_alias && options.resource_alias !== "member" ? options.resource_alias : undefined;
    const resource = resourceAlias ?? "member";
    client.execute("toggleLoadingOverlay", true);
    try {
        const member = core.cache.core.getResourceByKey<MemberTemplate>(resource, "uuid", options.uuid);
        const { uuid: issuer } = session.getIssuer();
        const email = getEmailCopy(member.email, (emailCopy) =>
            core.cache.core.findResourceByKey(resource, "email", emailCopy) !== null
        );
        const slug = member.slug ? shared.slug.getCopy(member.slug) : null;
        const memberCreated = await hook["member/create"](
            {
                first_name: member.first_name,
                last_name: member.last_name,
                email,
                created_by: issuer
            },
            resourceAlias
        );
        const memberData: MemberUpdate = {
            uuid: memberCreated.uuid,
            first_name: member.first_name,
            last_name: member.last_name,
            email,
            business_uuid: member.business_uuid,
            gender_uuid: member.gender_uuid,
            slug,
            page_uuid: member.page_uuid,
            sitemap_exclude: member.sitemap_exclude,
            active: false,
            updated_by: issuer,
            field: shared.field.getCopyValues(member)
        };
        await hook["member/update"](memberData, resourceAlias);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Member {email} duplicated as {copy}.", { email: member.email, copy: email })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the member: {error}", { error })
        );
        throw error;
    }
}
