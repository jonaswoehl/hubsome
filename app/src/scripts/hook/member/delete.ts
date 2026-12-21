import type { MemberDeleteTarget, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import session from "@src/scripts/session/index.js";
import { getMemberDeleteHandler } from "./delete-handler.js";

type MemberDeleteOption = {
    /** who deletes it - recorded with the cancelled subscriptions and handed to the extensions */
    issuer?: ResourceUUID | null;
    /** `self` when the member deletes their own account */
    by?: "self" | "other";
    /** the language of the request, for messages of the extensions */
    locale?: string | null;
    /**
     * a browser session that is not ended - the one of a listener where the member deletes their own account, so
     * it can still answer the page (e.g. send it to `/signout/frontend`)
     */
    session_keep?: string | null;
};

/**
 * deletes a member account with what belongs to it - the same for an administrator in the backend or the theme and
 * for a member deleting their own account (`DELETE /api/member/<uuid>`):
 *
 * 1. the `check` of every extension handler (`utility.member.onDelete`) - one that throws stops it, nothing changed
 * 2. every subscription of the account is cancelled right away at its provider - nobody pays for an account that is
 *    gone. a provider that fails stops the delete
 * 3. the `delete` of every extension handler - what the extensions keep of the member
 * 4. what points at the account with `on_delete` (`restrict`, `cascade`, `nullify`), as for any other item
 * 5. the member tokens of its apps and devices and its browser sessions end
 * 6. the account itself, its passkeys, second factor and images
 *
 * every item of the account deleted along the way would rebuild every session - they are rebuilt once at the end
 * instead (`runWithDeferredRebuild`). the account leaves the core cache on its own, with the items linking to it
 * written anew, rather than with every item of every resource rebuilt: that took a minute on a larger instance
 */
export default async function (
    uuid: ResourceUUID,
    /** in case a custom resource based on the member template should be deleted */
    resourceCode?: ResourceIdentifier,
    option: MemberDeleteOption = {}
): Promise<void> {
    return await core.cache.session.runWithDeferredRebuild(() => remove(uuid, resourceCode, option));
}

/**
 * 
 */
async function remove(
    uuid: ResourceUUID,
    resourceCode: ResourceIdentifier | undefined,
    option: MemberDeleteOption
): Promise<void> {
    if (resourceCode === "member") {
        resourceCode = undefined;
    }
    const memberData = await database.member.data.get(uuid, resourceCode);
    if (!memberData) {
        throw `member with uuid ${uuid} not found`;
    }
    const resource = resourceCode ?? "member";
    const target: MemberDeleteTarget = {
        resource,
        uuid,
        issuer: option.issuer ?? null,
        by: option.by ?? "other",
        locale: option.locale ?? null
    };
    const handlers = getMemberDeleteHandler();

    for (const { handler } of handlers) {
        await handler.check?.(target);
    }
    for (const subscription of hook["subscription/get-by-resource"](resource, uuid)) {
        if (subscription.status !== "expired") {
            await hook["subscription/cancel"](subscription.uuid, {
                immediately: true,
                reason: "account deleted",
                updated_by: target.issuer ?? "core"
            });
        }
    }
    for (const { handler } of handlers) {
        await handler.delete(target);
    }
    shared.onDelete.assertDeleteAllowed(resource, uuid);
    await shared.onDelete.applyOnDelete(resource, uuid, (item, itemResource) => hook["shared/delete"](item, itemResource));

    for (const token of hook["token/access/get-by-resource"](uuid, resource)) {
        await hook["token/delete"](token.uuid, { event: false });
    }
    // no session of the account is the usual case - getSessionIdsByResource throws then
    let sessionIds: string[] = [];
    try {
        sessionIds = session.registry.getSessionIdsByResource(uuid);
    } catch {}
    for (const sessionId of sessionIds.filter(item => item !== option.session_keep)) {
        await session.registry.destroySession(sessionId);
    }

    await database.member.data.remove(uuid, resourceCode);
    await database.passkey.data.removeByResource(resource, uuid);
    await database.two_factor.data.removeByResource(resource, uuid);
    await hook["file/media/delete-for-resource"]("member", uuid, null, { event: false });
    // the account and the copies of it in the items linking to it - not every item of every resource
    const written = await core.cache.core.removeCustomResourceItem(resource, uuid);
    await locale.dictionary.removeResourceItem(resource, uuid, written);
    if (!resourceCode) {
        await core.cache.core.cacheResourceLocale("member");
    }
    await core.cache.core.initializeResource("token");
    await core.cache.session.rebuild();
}
