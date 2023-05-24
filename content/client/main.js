const socket = new SocketClient("/");

socket.on("_core/client/refresh", function (response) {
    const { html, css, js, url } = response.data.site;
    updateSite(html, css, js, url, response.data.query_selector);
});

socket.on("_core/client/redirect", function (response) {
    const { url, query } = response.data;
    const urlNew = new URL(url);
    if (query) {
        for (const key in query) {
            urlNew.searchParams.set(key, query[key])
        }
    }
    window.location.href = urlNew;
})

socket.on("_core/client/reload", function() {
    window.location.reload()
})

socket.on("_core/client/focus", function(response) {
    if (response.data.focus) {
        document.querySelector(response.data.query_selector).focus()
    } else {
        document.querySelector(response.data.query_selector).blur()
    }
});

socket.on("_core/client/value", function(response) {
    document.querySelector(response.data.query_selector).value = response.data.value;
});

socket.on("_core/client/set-param", function(response) {
    const urlCurrent = new URL(window.location);
    urlCurrent.searchParams.set(response.data.key, response.data.value);
    window.history.pushState({}, "", urlCurrent)
})

socket.on("_core/client/render-async", function (response) {
    const target = document.querySelector(`[data-async-uuid="${response.uuid}"]`);
    const htmlRange = document.createRange().createContextualFragment(response.data);
    initializeListener(htmlRange);
    initializeCoreAnchor(htmlRange);
    target.replaceWith(htmlRange);
});

socket.on("_core/client/execute", function(response) {
    switch (response.status) {
        case "success":
            eval(`${response.data.method}(${response.data.data.join(", ")})`)
            break;
    }
});

socket.on("_core/client/download", function(response) {
    switch (response.status) {
        case "success":
            return downloadBuffer(response.data.buffer, response.data.name);
    }
})

/**
 * function to add a temporary anchor element for instantly downloading a buffer
 * @param {Buffer} buffer 
 * @param {String} fileName 
 */
function downloadBuffer(buffer, fileName) {
    // convert the buffer to a file
    const blob = new Blob([buffer], { type: "buffer" });
    // append an anonymous link to the DOM for downloading the file
    const tempLink = document.createElement("a");
    tempLink.href = window.URL.createObjectURL(blob);
    tempLink.download = fileName;
    // start the download
    tempLink.click();
    // remove the temporary element from the DOM again
    tempLink.remove();
}

function initializeListener(parentElement) {
    const target = parentElement ?? document;
    for (const listener of target.querySelectorAll("[data-listener-uuid]")) {
        const { listenerUuid, listenerEvent, listenerTimeout, listenerTarget } = listener.dataset;
        listener.removeEventListener(listenerEvent, executeListener);
        listener.addEventListener(listenerEvent, executeListener);
        const timeout = [];
        function executeListener(event) {
            event.preventDefault();
            if (listenerTimeout) {
                // clear all current timeouts
                for (const item of timeout) {
                    window.clearTimeout(item)
                }
                // create a timeout and store the id for reference in the timout array
                // avoids one socket request per key stroke
                const timeoutID = window.setTimeout(executeSocket, parseInt(listenerTimeout));
                timeout.push(timeoutID);
            } else {
                executeSocket();
            }
            function executeSocket() {
                class TargetData {
                    constructor(element) {
                        this.attributes = {};
                        for (const attribute of element.attributes) {
                            this.attributes[attribute.name] = attribute.value
                        }
                        this.tag = element.tagName.toLowerCase();
                        this.type = element.type ?? null;
                        this.value = element.value !== "" ? element.value : null;
                    }
                }
                const targetDefault = new TargetData(event.target);
                const targetCustom = listenerTarget ? [...event.target.querySelectorAll(listenerTarget)].map(function(item) {
                    return new TargetData(item)
                }) : null;
                socket.emit("listener", {
                    uuid: listenerUuid,
                    target: targetCustom ?? targetDefault
                })
            }
        }
    }
}

initializeCoreAnchor();
initializeListener();

function initializeCoreAnchor(parentElement) {
    const target = parentElement ?? document;
    const anchor = target.querySelectorAll('a[data-slug]');
    for (const item of anchor) {
        async function eventListener(event) {
            event.preventDefault();
            const slug = item.dataset.slug;
            const siteData = await renderSite(slug);
        }
        try {
            item.removeEventListener("click", eventListener);
        } catch (error) { }
        item.addEventListener("click", eventListener);
    }
}

async function renderSite(slug, options) {
    function render(slug, options) {
        return new Promise(function (resolve, reject) {
            try {
                socket.emit("render", {
                    slug: slug,
                    options: options
                }, function (response) {
                    if (response.status === "error") {
                        throw response.error
                    }
                    resolve(response.data)
                })
            } catch (error) {
                reject(error)
            }
        })
    };
    const siteData = await render(slug, options);
    const { html, css, js, url } = siteData;
    updateSite(html, css, js, url, document.querySelector('[data-core-type="root"]'));
}

function updateSite(html, css, js, url, selector) {
    const htmlRange = document.createRange().createContextualFragment(html);
    const replacement = htmlRange.querySelector(selector);
    document.querySelector(selector).replaceWith(replacement);
    document.querySelector('script[data-core-type="inject"]').innerHTML = js;
    eval(js);
    document.querySelector('style[data-core-type="inject"]').innerHTML = css;
    window.history.pushState(window.location.origin + url, "", window.location.origin + url);
    initializeCoreAnchor(replacement);
    initializeListener(replacement);
}