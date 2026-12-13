import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

/**
 * notes that a step of the setup with prefilled values was confirmed - the address or the language, which hubsome
 * fills in before the setup (APP_URL, the default language). `setup/complete` requires both, so a setup run by a
 * theme instead of hubsome's own calls this once the step was saved or accepted. only while the setup is open
 */
export default async function (step: "link" | "language"): Promise<void> {
    if (step !== "link" && step !== "language") {
        throw "invalid setup step";
    }
    const status = await database.setting.core.status.get();
    if (status.setup.complete) {
        throw "the setup is already complete";
    }
    await database.setting.core.status.updateSetupConfirmed(step, true);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
}
