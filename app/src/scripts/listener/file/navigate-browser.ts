import path from "path";

import type { Context, File, ListenerTarget } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    file: File;
    browser_id: string;
    path: string;
    root: string;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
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
        if (pathNew && root && root !== "") {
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
    } catch (error) { }
}

function tracePath(file: File): File[] {
    const pathTrace: File[] = [];
    let iteration = 0;
    if (file.path !== "/") {
        const filePathItems = file.path.split("/").slice(1);
        filePathItems.push(file.name);
        const filesCached = core.cache.core.get<File>("file");
        while (iteration < filePathItems.length) {
            const fileCurrent = filesCached.find((item) => {
                return (
                    item.name === filePathItems.at(iteration) &&
                    item.path ===
                    "/" + filePathItems.slice(0, iteration).join("/")
                );
            });
            if (!fileCurrent) {
                throw "error getting path trace file"
            }
            pathTrace.push(fileCurrent);
            iteration++;
        }
    } else {
        pathTrace.push(file);
    }
    return pathTrace;
}

async function refreshBrowser(
    client: Context["client"],
    setTempValue: Context["setTempValue"],
    browserQuerySelector: string,
    pathTrace: File[] | null,
    pathNew: string | null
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
