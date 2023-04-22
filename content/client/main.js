const socket = new SocketClient("/");

socket.on("rerender", async function (response) {
    const { html, css, js, url } = response.data;
    updateSite(html, css, js, url, "root");
})

socket.on("render/async", function (response) {
    document.querySelector(`template[data-async-uuid="${response.uuid}"]`).outerHTML = response.data;
});

function initializeListener() {
    for (const listener of document.querySelectorAll("[data-listener-uuid]")) {
        const { listenerUuid, listenerEvent, listener: listenerName } = listener.dataset;
        listener.removeEventListener(listenerEvent, executeListener)
        listener.addEventListener(listenerEvent, executeListener);
        function executeListener(event) {
            event.preventDefault();
            socket.emit("listener", {
                uuid: listenerUuid,
                target: {
                    value: event.target.value
                }
            })
        }
    }
}

initializeCoreAnchor();
initializeListener();

function initializeCoreAnchor() {
    const anchor = document.querySelectorAll('a[data-slug]');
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
    let query = "";
    switch (selector) {
        case "root":
            query = '[data-core-type="root"]';
            break;
    }
    const htmlRange = document.createRange().createContextualFragment(html);
    document.querySelector(query).innerHTML = htmlRange.querySelector(query).innerHTML;
    document.querySelector('script[data-core-type="inject"]').innerHTML = js;
    eval(js);
    document.querySelector('style[data-core-type="inject"]').innerHTML = css;
    window.history.pushState(window.location.origin + url, "", window.location.origin + url);
    initializeCoreAnchor();
    initializeListener();
}