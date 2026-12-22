import type { Context } from "@src/types/index.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";

/**
 * runs an action of the plan of the backups with the overlays around it - the message is what the action returns
 */
export async function runWithStatus(utility: Context, action: () => Promise<string>, error: string): Promise<void> {
    const { client, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const message = await action();
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", message);
    } catch (failure) {
        client.execute("toggleLoadingOverlay", false);
        const message = getErrorMessage(failure);
        client.execute("displayStatusOverlay", "#overlay-status-error", locale.translate(error, { error: message }));
        console.error("[backup]", failure);
    }
}
