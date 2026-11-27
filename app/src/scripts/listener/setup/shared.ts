import type { Context } from "@src/types/index.js";

/** the steps of the setup (views/site/setup.hbs) - the id of each step's tile */
export type SetupStep = "link" | "user" | "mailbox" | "language";

/** what the view shows in the step that failed - kept as a temporary value of the session */
export type SetupError = {
    step: SetupStep;
    message: string;
};

/**
 * runs a step of the setup: saves it, marks the setup complete once every step is done (see the hook setup/complete,
 * which throws as long as a step is missing) and renders the view anew. an error is shown in the tile of its step
 * instead of being lost - `describe` turns it into the message for the user
 */
export async function runSetupStep(
    step: SetupStep,
    utility: Context,
    save: () => Promise<void>,
    describe?: (error: unknown) => string | null
): Promise<void> {
    const { client, hook, locale, setTempValue, clearTempValue } = utility;
    try {
        await save();
        clearTempValue("setup_error");
    } catch (error) {
        console.log(`[scripts/listener/setup] step ${step} failed`, error);
        const setupError: SetupError = {
            step,
            message: describe?.(error) ?? locale.translate("The step could not be saved: {error}", { error: String(error) })
        };
        setTempValue("setup_error", setupError);
        await client.refresh();
        return;
    }
    try {
        await hook["setup/complete"]();
    } catch (error) {
        // a step is still missing - nothing to do
    }
    await client.refresh();
}

/** the text of an input, trimmed - null for an empty one */
export function readText(value: unknown): string | null {
    return typeof value === "string" && value.trim() ? value.trim() : null;
}
