import type { Context, ListenerTarget, SessionData } from "@src/types/index.js";

import { isMemberExportAllowed } from "@src/scripts/hook/member/export.js";

/**
 * downloads what the instance keeps of the signed-in member as a json file (hook `member/export`), a few times per
 * hour. sets the temporary value `member_export_error` (`{ code }`: `not_signed_in`, `too_many` or `export_failed`)
 * and refreshes, if it can not
 */
export default async function (
    target: ListenerTarget[],
    options: Record<string, never>,
    context: SessionData,
    utility: Context
) {
    const { client, hook, session, setTempValue } = utility;
    const fail = async function (code: string) {
        setTempValue("member_export_error", { code });
        await client.refresh();
    };
    const { resource, uuid } = session.getIssuer();
    if (!uuid || resource === "guest") {
        return fail("not_signed_in");
    }
    if (!isMemberExportAllowed(uuid)) {
        return fail("too_many");
    }
    try {
        const data = await hook["member/export"](uuid, resource);
        setTempValue("member_export_error", null);
        client.download(Buffer.from(JSON.stringify(data, null, 4), "utf-8"), `export-${new Date().toISOString().slice(0, 10)}.json`);
    } catch (error) {
        console.error("[@hubsome/member/export]", error);
        return fail("export_failed");
    }
}
