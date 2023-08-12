import path from "path";
import { core as cacheCore } from "../../core/cache/index.js";

export default async function (target, options, utility) {
    try {
        const { client, setTempValue } = utility;
        const { file, browser_id, path: optionPath, root } = options;
        switch (optionPath) {
            case "/":
                refreshBrowser(null, "/");
                return
        }
        const pathTrace = [];
        let pathNew = file ? path.join(file.path, file.name) : null;
        if (root && root !== "") {
            pathNew = pathNew.replace(root, "")
        }
        let iteration = 0;
        if (file.path !== "/") {
            const filePathItems = file.path.split("/").slice(1);
            filePathItems.push(file.name)
            const filesCached = cacheCore.get("file", false);
            while(iteration < filePathItems.length) {
                const fileCurrent = filesCached.find(function(item) {
                    return item.name === filePathItems.at(iteration) && item.path === "/" + filePathItems.slice(0, iteration).join("/")
                });
                pathTrace.push(fileCurrent);
                iteration++;
            }
        } else {
            pathTrace.push(file)
        }
        refreshBrowser(pathTrace, pathNew);

        function refreshBrowser(pathTrace, pathNew) {
            setTempValue("file_browser_path_trace", pathTrace);
            client.setParam("path", pathNew);
            client.refresh(browser_id ? `.file-browser[data-browser-id="${browser_id}"]` : ".file-browser");    
        }

    } catch(error) {
        console.log(error)
    }
}