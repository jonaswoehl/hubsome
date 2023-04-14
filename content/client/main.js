/*
*
*
*
*
*/

const socket = io("/", {
    transports: ["polling"]
});

class SocketClient {
    constructor(namespace) {

        this.webSocket = new WebSocket(`wss://${window.location.hostname}`);

        this.config = {
            connected: false,
            namespace: namespace
        };

        this.emitQueue = new Map();
        this.onQueue = new Map();
        this.callbackQueue = new Map();
        this.onAnyQueue = new Map();

        this.webSocket.addEventListener("open", function(event) {
            this.config.connected = true;
            if (this.emitQueue.size > 0) {
                for (const uuid of this.emitQueue.keys()) {
                    this.executeEmit(uuid);
                }
            }
        }.bind(this));

        this.webSocket.addEventListener("message", function(event) {
            const packet = new this.SocketPacketIncoming(event.data);
            switch (packet.route) {
                case "_callback":
                    const { uuid, data } = packet.data;
                    const callback = this.callbackQueue.get(uuid);
                    callback(...data);
                    break;
            }
            // trigger the onAny client listener
            for (const [uuid, callback] of this.onAnyQueue.entries()) {
                callback(packet)
            };
        }.bind(this));

        this.webSocket.addEventListener("close", function(event) {
            console.log(event)
            this.config.connected = false;
        }.bind(this));


        this.connected = this.config.connected;
        
        this.SocketPacketOutgoing = class SocketPacketOutgoing {
            constructor(uuid, route, data) {
                this.namespace = namespace;
                this.uuid = uuid;
                this.route = route;
                this.data = data;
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

    executeEmit(emitUuid) {
        const emitDataset = this.emitQueue.get(emitUuid);
        this.webSocket.send(JSON.stringify(emitDataset.packet));
    }

    emit(route, ...data) {
        const emitUuid = crypto.randomUUID();
        this.emitQueue.set(
            uuid, 
            {
                data: data,
                packet: new this.SocketPacketOutgoing(emitUuid, route, this.encodeData(data))
            }
        );
        // if the socket is currently connected, execute the emit immediately
        if (this.config.connected) {
            this.executeEmit(emitUuid)
        }
    };

    encodeData(data) {
        try {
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
        this.callbackQueue.set(route, callback);
    };

    /**
     * 
     * @param { function } callback 
     */
    onAny(callback) {
        this.onAnyQueue.set(crypto.randomUUID(), callback);
    }

};
const socketCustom = new SocketClient("/");

socketCustom.onAny(function(data) {
    console.log("received message")
    console.log(data)
});

socketCustom.emit("test", {
    hallo: "hallooo"
}, function(response) {
    console.log("RUNNING CALLBACK")
    console.log(response)
})
/*
const socket2 = new WebSocket(`wss://${window.location.hostname}`)
console.log(socket2)
socket2.addEventListener("open", function(event) {
    socket2.send("hallo")
});

socket2.addEventListener("message", function(event) {
    console.log(event)
    console.log(event.data)
})
*/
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