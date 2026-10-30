import type { Context } from "@src/types/index.js";

/**
 * runs a step of the subscription backend with the loading overlay and a status message - the error of the
 * hook goes to the message and is thrown again, like the other listeners of the backend
 */
export async function runWithStatus(utility: Context, task: () => Promise<string>, errorText: string): Promise<void> {
    const { client, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const message = await task();
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", message);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", locale.translate(errorText, { error }));
        throw error;
    }
}
