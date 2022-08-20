function extend(extensionItem) {
    return new Promise(function(resolve, reject) {
        try {
            extensionItem.config = JSON.parse(extensionItem.config);
            extensionItem.data = JSON.parse(extensionItem.data);
            resolve(extensionItem);
        } catch(error) {
            reject(error)
        }
    })
}

export { extend }