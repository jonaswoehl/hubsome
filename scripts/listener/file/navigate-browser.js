import path from "path";
import { core as cacheCore } from "../../core/cache/index.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    try {
        const { client, setTempValue } = utility;
        const { file, browser_id, path: optionPath, root } = options;
        const browserQuerySelector = browser_id
            ? `.file-browser[data-browser-id="${browser_id}"]`
            : ".file-browser";
        switch (optionPath) {
            case "/":
                refreshBrowser(
                    client,
                    setTempValue,
                    browserQuerySelector,
                    null,
                    "/"
                );
                return;
        }
        let pathNew = file ? path.join(file.path, file.name) : null;
        if (root && root !== "") {
            pathNew = pathNew.replace(root, "");
        }
        const pathTrace = tracePath(file);
        refreshBrowser(
            client,
            setTempValue,
            browserQuerySelector,
            pathTrace,
            pathNew
        );
    } catch (error) {}
}

function tracePath(file) {
    const pathTrace = [];
    let iteration = 0;
    if (file.path !== "/") {
        const filePathItems = file.path.split("/").slice(1);
        filePathItems.push(file.name);
        const filesCached = cacheCore.get("file", false);
        while (iteration < filePathItems.length) {
            const fileCurrent = filesCached.find(function (item) {
                return (
                    item.name === filePathItems.at(iteration) &&
                    item.path ===
                        "/" + filePathItems.slice(0, iteration).join("/")
                );
            });
            pathTrace.push(fileCurrent);
            iteration++;
        }
    } else {
        pathTrace.push(file);
    }
    return pathTrace;
}

async function refreshBrowser(
    client,
    setTempValue,
    browserQuerySelector,
    pathTrace,
    pathNew
) {
    setTempValue("file_browser_path_trace", pathTrace);
    client.setParam("path", pathNew);
    const refreshSelector = [
        browserQuerySelector,
        "#overlay-directory-create",
        "#overlay-file-create"
    ];
    await client.refresh(refreshSelector.join(", "));
    client.execute("initializeFileBrowser", browserQuerySelector);
}

export { refreshBrowser, tracePath };
