function extend(fileItem) {
    return new Promise(function(resolve, reject) {
        try {
            try {
                if (fileItem.config !== null) {
                    fileItem.config = JSON.parse(fileItem.config)
                }
            } catch(error) {}
            resolve(fileItem)
        } catch(error) {
            reject(error)
        }        
    })
}

export {extend}