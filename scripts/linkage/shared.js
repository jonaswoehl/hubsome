function getFetchOptions(serverItem, method, body, cookie) {
    const options = {
        method,
        headers: {
            "Authorization": `Bearer ${serverItem.token}`,
            "Cookie": cookie ?? ""
        }
    }
    if (body) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }
    return options
}

export {
    getFetchOptions
}