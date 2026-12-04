import type { Context, File, ListenerTarget } from "@src/types/index.js";

type ListenerOptions = {
    file: File;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, setTempValue } = utility;
    try {
        setTempValue("file_update", options.file);
        await client.refresh("#overlay-file-update");
        client.execute(
            "initializeMultiSelect",
            "#overlay-file-update .multi-select"
        );
        client.execute("toggleOverlay", "#overlay-file-update");
    } catch (error) {
        // the overlay stays closed - so the reason shows in the log at least
        console.log(error);
    }
}
