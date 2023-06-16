const socket = new SocketClient("/");

socket.on("_core/client/refresh", function (response) {
    const { 
        html, 
        css, 
        js, 
        url, 
        query_selector 
    } = response.data;
    updateSiteFragment(html, css, js, url, query_selector);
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

socket.on("_core/client/delete-param", function(response) {
    const urlCurrent = new URL(window.location);
    urlCurrent.searchParams.delete(response.data.key);
    window.history.pushState({}, "", urlCurrent);
})

socket.on("_core/client/clear-params", function() {
    const urlCurrent = new URL(window.location);
    const deleteKey = [];
    for (const key of urlCurrent.searchParams.keys()) {
        deleteKey.push(key)
    }
    for (const key of deleteKey) {
        urlCurrent.searchParams.delete(key)
    }
    window.history.pushState({}, "", urlCurrent);
})

socket.on("_core/client/set-param", function(response) {
    const urlCurrent = new URL(window.location);
    urlCurrent.searchParams.set(response.data.key, response.data.value);
    window.history.pushState({}, "", urlCurrent);
})

socket.on("_core/client/render-async", function (response) {
    const target = document.querySelector(`[data-async-uuid="${response.uuid}"]`);
    if (!target) {
        return
    }
    const htmlRange = document.createRange().createContextualFragment(response.data);
    initializeListener(htmlRange);
    target.replaceWith(htmlRange);
});

socket.on("_core/client/execute", function(response) {
    if (response.status !== "success") {
        return
    }
    try {
        window[response.data.method](...response.data.data);
    } catch(error) {
        console.log(error)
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
    for (const listener of target.querySelectorAll("[data-listener-event]")) {
        const { listenerUuid, listenerEvent, listenerTimeout, listenerTarget, listenerName, listenerFor } = listener.dataset;
        if (listenerFor) {
            const listenerTarget = document.querySelector(`[data-listener-name="${listenerFor}"]`);
            const { listenerEvent: listenerTargetEvent } = listenerTarget.dataset;
            if (listenerEvent === "init") {
                executeForListener(getListenerForOptions(listener))
            }
            listener.removeEventListener(listenerEvent, executeForListener);
            listener.addEventListener(listenerEvent, executeForListener);
            const timeout = [];
            function executeForListener(event) {
                event.preventDefault();
                if (listenerTimeout) {
                    // clear all current timeouts
                    for (const item of timeout) {
                        window.clearTimeout(item)
                    }
                    // create a timeout and store the id for reference in the timout array
                    // avoids one socket request per key stroke
                    const timeoutID = window.setTimeout(executeDispatch, parseInt(listenerTimeout));
                    timeout.push(timeoutID);
                } else {
                    executeDispatch();
                }
                function executeDispatch() {
                    const eventObject = new Event(listenerTargetEvent, {
                        cancelable: true
                    });
                    eventObject.listener = {
                        trigger: listenerUuid
                    }
                    listenerTarget.dispatchEvent(eventObject);
                }
            }
            continue
        }
        function getListenerForOptions(target) {
            return {
                preventDefault: function() {
                    return true
                },
                target
            }
        }
        if (listenerEvent === "init") {
            executeListener(getListenerForOptions(listener))
            continue
        }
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
                        switch (element.type) {
                            case "checkbox":
                                this.value = element.checked;
                                break;
                            default:
                                this.value = element.value !== "" ? element.value : null;
                                break;
                        }
                        
                    }
                }
                // necessary in case a child element of the listener target triggers the event
                const target = event.target.dataset.listenerUuid ? event.target : event.target.closest("[data-listener-uuid]")
                const targetDefault = new TargetData(target);
                const targetCustom = listenerTarget ? [...target.querySelectorAll(listenerTarget)].map(function(item) {
                    return new TargetData(item)
                }) : null;
                socket.emit("listener", {
                    uuid: listenerUuid,
                    target: targetCustom ?? targetDefault,
                    trigger: event.listener?.trigger ?? null
                })
            }
        }
    }
}

initializeListener();

function updateSiteFragment(html, css, js, url, selector) {
    console.log(selector)
    const htmlRange = document.createRange().createContextualFragment(html);
    const replacement = htmlRange.querySelector(selector);
    const script = document.createElement("script");
    script.innerHTML = js;
    // replacement.appendChild(script)
    document.querySelector(selector).replaceWith(replacement);
    // document.querySelector('script[data-core-type="inject"]').innerHTML = js;
    eval(js)
    // document.querySelector('style[data-core-type="inject"]').innerHTML = css;
    initializeListener(replacement);
}