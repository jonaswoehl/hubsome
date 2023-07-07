function extend(fileItem) {
    return new Promise(function(resolve, reject) {
        try {
            try {
                if (fileItem.config !== null) {
                    fileItem.config = JSON.parse(fileItem.config)
                }
                fileItem._type = "file";
            } catch(error) {}
            resolve(fileItem)
        } catch(error) {
            reject(error)
        }        
    })
}

export {extend}