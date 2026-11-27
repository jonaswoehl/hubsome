import type { Context, Policy, PolicyResource, PolicyUpdate, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** the length of the column code of a policy */
const codeLengthMax = 50;

/**
 * duplicates a policy, e.g. from the resource list: the code is unique, so the copy gets the code with the addition
 * "_copy" ("_copy_2", …) and the name the addition "(Copy)" - along with the businesses, members and memberships it
 * applies to. the copy guards no content yet and is inactive, so it does not take effect unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const policy = core.cache.core.getResourceByKey<Policy>("policy", "uuid", options.uuid);
        const policyAll = core.cache.core.get<Policy>("policy") ?? [];
        const { uuid: issuer } = session.getIssuer();
        const code = getCodeCopy(policy.code, (codeCopy) => policyAll.some(item => item.code === codeCopy));
        const name = locale.translate("{title} (Copy)", { title: policy.name });
        const policyCreated = await hook["policy/create"]({ code, name, active: false, created_by: issuer });
        const item: NonNullable<PolicyUpdate["item"]> = [];
        for (const resource of ["business", "member", "membership"] as PolicyResource[]) {
            const resourceItems = policy.item?.[resource];
            if (resourceItems?.length) {
                item.push({
                    resource,
                    resource_uuid: resourceItems.map(({ uuid }) => uuid),
                    inverse: policy.inverse?.includes(resource) ?? false
                });
            }
        }
        const policyData: PolicyUpdate = {
            uuid: policyCreated.uuid,
            code,
            name,
            active: false,
            item: item.length > 0 ? item : null,
            updated_by: issuer
        };
        await hook["policy/update"](policyData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Policy {code} duplicated as {copy}.", { code: policy.code, copy: code })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the policy: {error}", { error })
        );
        throw error;
    }
}

/**
 * the first free code of a copy: `{code}_copy`, then `{code}_copy_2`, … - with "_", as an identifier must not hold
 * "-", "@" or whitespace, shortened to fit the column
 */
function getCodeCopy(code: string, isTaken: (code: string) => boolean): string {
    for (let index = 1; index < 1000; index++) {
        const suffix = index === 1 ? "_copy" : `_copy_${index}`;
        const codeCopy = code.slice(0, codeLengthMax - suffix.length) + suffix;
        if (!isTaken(codeCopy)) {
            return codeCopy;
        }
    }
    throw `no free code for a copy of ${code}`;
}
