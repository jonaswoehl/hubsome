/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, setTempValue } = utility;
    try {
        setTempValue("file_update", options.file);
        await client.refresh("#overlay-file-update");
        client.execute(
            "initializeMultiSelect",
            "#overlay-file-update .multi-select"
        );
        client.execute("toggleOverlay", "#overlay-file-update");
    } catch (error) {}
}
