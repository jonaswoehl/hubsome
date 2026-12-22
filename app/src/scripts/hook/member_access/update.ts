import type { MemberAccess } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { announce } from "@src/scripts/core/cluster/sync.js";
import { getMemberAccessAdmin, isMemberAccessOpenable, loadMemberAccessAdmin } from "@src/scripts/member-access/rules.js";
import { assertMemberAccessShape, checkMemberAccess } from "@src/scripts/member-access/validate.js";
import { clearMemberAccessContext } from "@src/scripts/member-access/context.js";
import { recordEvent } from "@src/scripts/hook/event/shared.js";

/**
 * stores the member access rules an admin sets for a resource - of hubsome or a custom one. they win over those of
 * the extensions. `false` closes the resource to members, `null` takes the rules of the admin back. every session is
 * rebuilt, as the rules decide what the pages hold
 */
export default async function (
    resource: string,
    rule: MemberAccess | false | null,
    options: { created_by: string }
): Promise<void> {
    if (!isMemberAccessOpenable(resource)) {
        throw new StatusError(400, "not_openable", `the member access rules can not open ${resource}`);
    }
    if (rule !== null) {
        assertMemberAccessShape(rule, resource);
        const problem = rule ? checkMemberAccess(resource, rule) : [];
        if (problem.length > 0) {
            throw new StatusError(422, "rule_invalid", problem.join("; "));
        }
    }
    const before = getMemberAccessAdmin(resource);
    const stored = await database.member_access.data.getByResource(resource);
    if (rule === null) {
        if (!stored) {
            return;
        }
        await database.member_access.data.remove(resource);
    } else {
        await database.member_access.data.set(resource, rule, options);
    }
    await loadMemberAccessAdmin();
    announce("member_access");
    clearMemberAccessContext();
    await core.cache.session.rebuild();
    const row = stored ?? await database.member_access.data.getByResource(resource);
    if (row) {
        await recordEvent({
            resource: "member_access",
            resource_uuid: row.uuid,
            event: "member_access/update",
            created_by: options.created_by,
            data: { resource, before, after: rule }
        });
    }
}
