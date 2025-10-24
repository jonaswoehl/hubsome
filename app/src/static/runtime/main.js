class TargetData {
    constructor(element) {
        this.attributes = {};
        for (const attribute of element.attributes) {
            this.attributes[attribute.name] = attribute.value || null
        }
        this.tag = element.tagName.toLowerCase();
        this.type = element.type ?? null;
        switch (element.type) {
            case "checkbox":
                this.value = element.checked;
                break;
            case "number":
                this.value = parseFloat(element.value);
                break;
            default:
                this.value = element.value || null;
                break;
        }
    }
}

socket.on("@hubsome/client/refresh", function (response) {
    const { 
        html, 
        css, 
        js, 
        url, 
        query_selector 
    } = response.data;
    updateSiteFragment(html, css, js, url, query_selector);
});

socket.on("@hubsome/client/redirect", function (response) {
    const { url, query } = response.data;
    const urlNew = new URL(url);
    if (query) {
        for (const key in query) {
            urlNew.searchParams.set(key, query[key])
        }
    }
    window.location.href = urlNew;
})

socket.on("@hubsome/client/reload", function() {
    window.location.reload()
})

socket.on("@hubsome/client/focus", function(response) {
    if (response.data.focus) {
        document.querySelector(response.data.query_selector).focus()
    } else {
        document.querySelector(response.data.query_selector).blur()
    }
});

socket.on("@hubsome/client/value", function(response) {
    document.querySelector(response.data.query_selector).value = response.data.value;
});

socket.on("@hubsome/client/delete-param", function(response) {
    const urlCurrent = new URL(window.location);
    urlCurrent.searchParams.delete(response.data.key);
    window.history.pushState({}, "", urlCurrent);
})

socket.on("@hubsome/client/clear-params", function() {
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

socket.on("@hubsome/client/set-param", function(response) {
    const urlCurrent = new URL(window.location);
    urlCurrent.searchParams.set(response.data.key, response.data.value);
    window.history.pushState({}, "", urlCurrent);
})

socket.on("@hubsome/client/render-async", function (response) {
    const target = document.querySelector(`[data-async-uuid="${response.uuid}"]`);
    if (!target) {
        return
    }
    const htmlRange = document.createRange().createContextualFragment(response.data);
    initializeListener(htmlRange);
    initializeAsync(htmlRange);
    target.replaceWith(htmlRange);
});

socket.on("@hubsome/client/execute", function(response) {
    if (response.status !== "success") {
        return
    }
    try {
        window[response.data.method](...response.data.data);
    } catch(error) {}
});

socket.on("@hubsome/client/download", function(response) {
    switch (response.status) {
        case "success":
            return downloadBuffer(response.data.buffer, response.data.name);
    }
})

socket.on("connection", function() {
    initializeListener();
    initializeAsync();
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

/**
 * 
 * @param {string|Element} parentElement 
 * @returns 
 */
function initializeAsync(parentElement) {
    const target = parentElement ?? document;
    const templateElements = target.querySelectorAll("[data-async-uuid]");
    if (templateElements.length === 0) {
        return
    }
    const asyncUuid = [...templateElements].map(function(item) {
        return item.dataset.asyncUuid
    })
    socket.emit("register-async", asyncUuid.length > 0 ? asyncUuid : null);
}

/** @type {boolean} evaluates to true if not site html was yet replaced by listeners */
let isInitialSiteLoad = true;

/**
 * 
 * @param {string|Element} parentElement 
 * @returns 
 */
function initializeListener(parentElement) {
    const target = parentElement ?? document;
    const listenerElements = target.querySelectorAll(":scope[data-listener-event], [data-listener-event]");
    const listeners = Array.from(listenerElements)
    if (target.dataset?.listenerEvent) {
        listeners.push(target)
    }
    if (listeners.length === 0) {
        return
    }
    // assign listener to client uuid
    const listenerUuid = listeners.map(function(item) {
        return item.dataset.listenerUuid
    })
    socket.emit("register-listener", listenerUuid.length > 0 ? listenerUuid : null);
    for (const listener of listeners) {
        try {
            const timeout = [];
            const interval = [];
            const { listenerUuid, listenerEvent, listenerTimeout, listenerInterval, listenerTarget, listenerTargetScope, listenerName, listenerFor, listenerOf, listenerType } = listener.dataset;
            if (listenerOf) {
                continue
            }
            if (listenerFor) {
                const listenerTarget = document.querySelector(`[data-listener-name="${listenerFor}"]`);
                const { listenerEvent: listenerTargetEvent } = listenerTarget.dataset;
                switch (listenerEvent) {
                    case "init":
                        executeForListener(getListenerForOptions(listener));
                        break;
                    case "siteload":
                        if (!isInitialSiteLoad) {
                            continue;
                        }
                        executeListener(getListenerForOptions(listener));
                        continue;
                    case "drop":
                        listenerTarget.addEventListener("dragover", function(event) {
                            event.preventDefault()
                        })
                        break;
                    case "mutation":
                        break;
                }
                listener.removeEventListener(listenerEvent, executeForListener);
                listener.addEventListener(listenerEvent, executeForListener);

                /**
                 * 
                 * @param {Event} event 
                 */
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

                    /**
                     * 
                     */
                    function executeDispatch() {
                        const eventObject = new Event(listenerTargetEvent, {
                            cancelable: true
                        });
                        eventObject.listener = {
                            trigger: listenerUuid,
                            target: listener.dataset.listenerTarget ? [...(listenerTargetScope === "document" ? document : listener).querySelectorAll(listener.dataset.listenerTarget)].map(function(item) {
                                return new TargetData(item)
                            }) : null
                        }
                        listenerTarget.dispatchEvent(eventObject);
                    }
                }
                continue
            }

            /**
             * 
             * @param {*} target 
             * @returns 
             */
            function getListenerForOptions(target) {
                return {
                    preventDefault: function() {
                        return true
                    },
                    target
                }
            }
            switch (listenerEvent) {
                case "init":
                    executeListener(getListenerForOptions(listener));
                    continue;
                case "siteload":
                    if (!isInitialSiteLoad) {
                        continue;
                    }
                    executeListener(getListenerForOptions(listener));
                    continue;
                case "drop":
                    listener.addEventListener("dragover", function(event) {
                        event.preventDefault()
                    })
                    break;
                case "mutation":
                    const observer = new MutationObserver(function(mutationList, observer) {
                        executeListener(getListenerForOptions(listener))
                    });
                    observer.observe(listener, {
                        attributes: false,
                        childList: true,
                        subtree: true
                    })
                    break;
            }
            listener.removeEventListener(listenerEvent, executeListener);
            listener.addEventListener(listenerEvent, executeListener);

            /**
             * 
             * @param {Event} event 
             */
            function executeListener(event) {
                event.preventDefault();
                if (listenerTimeout) {
                    // clear all current timeouts
                    for (const item of timeout) {
                        window.clearTimeout(item)
                    }
                    // create a timeout and store the id for reference in the timout array
                    const timeoutID = window.setTimeout(executeSocket, parseInt(listenerTimeout));
                    timeout.push(timeoutID);
                } else if (listenerInterval) {
                    // clear all current intervals
                    for (const item of interval) {
                        window.clearInterval(item)
                    }
                    executeSocket();
                    // create an interval and store the id for reference in the interval array
                    const intervalId = window.setInterval(executeSocket, parseInt(listenerInterval));
                    interval.push(intervalId);
                } else {
                    executeSocket();
                }

                /**
                 * 
                 * @returns 
                 */
                async function executeSocket() {
                    // necessary in case a child element of the listener target triggers the event
                    const target = event.target.dataset.listenerUuid ? event.target : event.target.closest("[data-listener-uuid]")
                    const targetDefault = new TargetData(target);
                    let targetCustom = null;
                    if (listenerTarget) {
                        targetCustom = [];
                        for (const item of [...(listenerTargetScope === "document" ? document : target).querySelectorAll(listenerTarget)]) {
                            const data = new TargetData(item);
                            switch (item.type) {
                                case "file":
                                    if (item.dataset.listenerType === "transfer") {
                                        continue
                                    }
                                    try {
                                        const { name, type, size } = item.files[0];
                                        data.value = {
                                            buffer: await readFile(item),
                                            name,
                                            size,
                                            type
                                        }
                                    } catch(error) {};
                                    break;
                            }
                            targetCustom.push(data)
                        }
                    }
                    const { listenerType } = target.dataset;
                    emitSocket();
                    switch (listenerType) {
                        case "transfer":
                            transferTarget(target, listenerName);
                            return;
                    }

                    /**
                     * 
                     * @param {*} trigger 
                     */
                    function emitSocket(trigger) {
                        socket.emit("listener", {
                            uuid: listenerUuid,
                            // if the listener is triggered by another listener, the target of the triggering listener is used
                            target: event.listener?.target ?? (targetCustom ?? targetDefault),
                            self: `[data-listener-uuid="${listenerUuid}"]`,
                            trigger: trigger ?? (event.listener?.trigger ?? null)
                        });
                    }
    
                    const targetListenerName = target.dataset.listenerName;
                    if (targetListenerName) {
                        const listenerOf = document.querySelectorAll(`[data-listener-of="${targetListenerName}"][data-listener-event="${target.dataset.listenerEvent}"]`);
                        for (const item of listenerOf) {
                            const { listenerUuid, listenerType, listenerName } = item.dataset;
                            switch (listenerType) {
                                case "transfer":
                                    transferTarget(item, listenerName);
                                    break;
                                default:
                                    emitSocket(listenerUuid);
                                    break;
                            }
                        }
                    }
    
                    /**
                     * 
                     * @param {Element} item 
                     * @param {string} receiveName 
                     * @returns 
                     */
                    async function transferTarget(item, receiveName) {
                        if (!(item.tagName === "INPUT" && item.type === "file")) {
                            return
                        }
                        const { name, type, size } = item.files[0];
                        const transferOptions = {
                            name,
                            size,
                            type
                        };
                        const buffer = await readFile(item);
                        setTimeout(function() {
                            socket.transfer(receiveName, buffer, transferOptions)
                        }, 500);
                    }
                }
            }
        } catch(error) {}
    }
}

/**
 * 
 * @param {Element} item 
 * @returns 
 */
function readFile(item) {
    return new Promise(function(resolve, reject) {
        const reader = new FileReader();
        reader.addEventListener("loadend", function(event) {
            if (event.target.readyState === FileReader.DONE) {
                resolve(reader.result)
            }
        }, false);
        reader.readAsArrayBuffer(item.files[0]);
    })
}

/**
 * 
 * @param {string} html 
 * @param {string} css 
 * @param {string} js 
 * @param {string} url 
 * @param {string} selector 
 */
function updateSiteFragment(html, css, js, url, selector) {
    const htmlRange = document.createRange().createContextualFragment(html);
    const regex = /\,\s/gm;
    if (regex.test(selector)) {
        for (const target of selector.split(regex)) {
            replace(target)
        }
    } else {
        replace(selector)
    }

    /**
     * 
     * @param {string} selector 
     */
    function replace(selector) {
        isInitialSiteLoad = false;
        const replacements = htmlRange.querySelectorAll(selector);
        let index = 0;
        for (const item of document.querySelectorAll(selector)) {
            const replacement = replacements[index];
            item.replaceWith(replacement);
            initializeListener(replacement);
            initializeAsync(replacement);
            index++;
        }
        // document.querySelector('script[data-core-type="inject"]').innerHTML = js;
        eval(js)
        // document.querySelector('style[data-core-type="inject"]').innerHTML = css;
    }
}