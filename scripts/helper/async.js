import crypto from "crypto";

export default function (options) {
    const uuid = crypto.randomUUID();
    this.asyncCallback = async function (data, options) {
        const result = options.fn(
            {
                ...this,
                ...data
            }
        );

        setTimeout(async function() {
            const { io } = await import("../socket/connection.js");
            // send the rendered html via socket to the client
            io.to(options.data.root.session.id).emit("render/async", {
                uuid: uuid,
                data: result
            })
        }, 1000)
    };
    // execute the async helper inside
    options.fn(this)
    return `<template data-async-uuid=${uuid}></template>`
}