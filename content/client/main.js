/*
*
*
*
*
*/

class SocketClient {
    constructor(namespace, options) {

        this.webSocket = new WebSocket(`wss://${window.location.hostname}`);

        this.config = {
            connected: false,
            handshake_complete: false,
            client_uuid: null,
            namespace: namespace ? namespace : null
        };

        this.emitQueue = new Map();
        this.onQueue = new Map();
        this.callbackQueue = new Map();
        this.onAnyQueue = new Map();

        this.webSocket.addEventListener("open", function(event) {
            console.log("OPEN")
            this.config.connected = true;
            this.registerEmit("_handshake", null, true, true);
        }.bind(this));

        this.webSocket.addEventListener("message", function(event) {
            const { route: packetRoute, data: packetData } = new this.SocketPacketIncoming(event.data);
            console.log(packetRoute)
            // trigger the onAny client listener
            for (const callback of this.onAnyQueue.values()) {
                callback(packetData)
            };
            switch (packetRoute) {
                case "_handshake":
                    this.config.handshake_complete = true;
                    this.config.client_uuid = packetData.client_uuid;
                    for (const emitUuid of this.emitQueue.keys()) {
                        this.executeEmit(emitUuid)
                    }
                    return
                case "_callback":
                    const { uuid, data } = packetData;
                    const callback = this.callbackQueue.get(uuid);
                    callback(...data);
                    return
            };
            console.log(this.onQueue)
            if (this.onQueue.has(packetRoute) === false) {
                console.log(`no listener registered for route ${packetRoute}`)
                return
            }
            const onRouteQueue = this.onQueue.get(packetRoute);
            for (const onCallback of onRouteQueue.values()) {
                console.log(packetData)
                onCallback(packetData)
            }
        }.bind(this));

        this.webSocket.addEventListener("close", function(event) {
            this.config.connected = false;
            this.config.handshake_complete = false;
            this.config.client_uuid = null;
        }.bind(this));


        this.connected = this.config.connected;
        
        this.SocketPacketOutgoing = class SocketPacketOutgoing {
            constructor(uuid, route, data) {
                this.namespace = namespace;
                this.uuid = uuid;
                this.route = route;
                if (data) {
                    this.data = data;
                }
            }
        };

        this.SocketPacketIncoming = class SocketPacketIncoming {
            constructor(string) {
                try {
                    const packetDecoded = JSON.parse(string);
                    
                    this.uuid = packetDecoded.uuid;
                    this.route = packetDecoded.route;
                    this.data = packetDecoded.data;
                } catch(error) {
                    throw error
                }
            }
        }
    }

    registerEmit(route, data, once, force) {
        const emitUuid = crypto.randomUUID();
        this.emitQueue.set(
            emitUuid, 
            {
                data: data,
                packet: new this.SocketPacketOutgoing(emitUuid, route, this.encodeData(data)),
                once: once,
                force: force
            }
        );
        // if the socket is currently connected, execute the emit immediately
        this.executeEmit(emitUuid);
        return emitUuid
    }

    executeEmit(emitUuid) {
        const { packet: emitPacket, once: emitOnce, force: emitForce } = this.emitQueue.get(emitUuid);
        if (!emitForce && this.config.handshake_complete === false) {
            return
        }
        this.webSocket.send(JSON.stringify(emitPacket));
        if (emitOnce) {
            this.revokeEmit(emitUuid)
        }
    }

    revokeEmit(emitUuid) {
        this.emitQueue.delete(emitUuid);
    }

    emit(route, ...data) {
        this.registerEmit(route, data, false, false);
    };

    encodeData(data) {
        try {
            console.log(data)
            if (!data || data.length === 0) {
                return null
            }
            const dataEncoded = [];
            for (const item of data) {
                switch (typeof item) {
                    case "function":
                        const uuid = crypto.randomUUID();
                        this.callbackQueue.set(uuid, item.bind(uuid));
                        dataEncoded.push(`callback/${uuid}`);
                        break;
                    default:
                        dataEncoded.push(item)
                        break;
                };
            }
            return JSON.stringify(dataEncoded)
        } catch(error) {
            throw error
        }
    }

    decodeData(dataString) {

    }

    on(route, callback) {
        this.registerOn(null, route, callback);
    };

    registerOn(uuid, route, callback) {
        if (this.onQueue.has(route) === false) {
            this.onQueue.set(route, new Map())
        }
        const routeOnQueue = this.onQueue.get(route);
        for (const callbackOriginal of routeOnQueue.values()) {
            if (callbackOriginal.toString() === callback.toString()) {
                return
            }
        }
        if (!uuid) {
            uuid = crypto.randomUUID();
        }
        console.log(`registered on with route ${route}`)
        routeOnQueue.set(uuid, callback);
        this.onQueue.set(route, routeOnQueue);
    }

    /**
     * 
     * @param { function } callback 
     */
    onAny(callback) {
        this.onAnyQueue.set(crypto.randomUUID(), callback);
    }

};
const socket = new SocketClient("/");

socket.onAny(function(data) {
    console.log("received message")
    console.log(data)
});

/*
const socket = io("/", {
    transports: ["polling"]
});
*/
socket.on("rerender", async function (response) {
    const { html, css, js, url } = response.data;
    updateSite(html, css, js, url, "root");
})

socket.on("render/async", function (response) {
    console.log(document.querySelector(`template[data-async-uuid="${response.uuid}"]`))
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