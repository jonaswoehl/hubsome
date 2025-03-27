import { createCanvas } from "canvas";
import JsBarcode from "jsbarcode";

/**
 *
 * @param {string} type
 * @param {string|number} value
 * @param {object} [options]
 * @param {"pdf" | "svg" | "png" | "jpg" | "jpeg"} [options.format] defaults to pdf
 * @param {"buffer" | "base64"} [options.output] defaults to buffer
 * @param {number} [options.height] defaults to 100
 * @param {number} [options.width] defaults to 2
 * @param {string} [options.color]
 * @param {string} [options.background]
 * @param {boolean} [options.display_value] wether to display the numbers or only the bars; defaults to true
 * @returns {Buffer|string} a buffer or data url representation of the file; depends on the output option
 */
export default function (type, value, options) {
    try {
        if (!type) {
            throw "missing barcode type";
        }
        if (!value) {
            throw "missing value";
        }
        if (typeof value !== "string") {
            value = value.toString();
        }
        type = type.toUpperCase();

        // default values
        if (!options) {
            options = {};
        }
        if (!options.format) {
            options.format = "pdf";
        }
        if (!options.output) {
            options.output = "buffer";
        }
        if (options.display_value === undefined) {
            options.display_value = true;
        }
        if (!options.width) {
            options.width = 2;
        }
        if (!options.height) {
            options.height = 100;
        }

        let mimeType;
        switch (options.format) {
            case "pdf":
                mimeType = "application/pdf";
                break;
            case "svg":
                mimeType = "image/svg+xml";
                break;
            case "png":
                mimeType = "image/png";
                break;
            case "jpg":
            case "jpeg":
                mimeType = "image/jpeg";
                break;
            default:
                throw `unsupported output format ${options.format}`;
        }
        // @ts-ignore
        const canvas = ["pdf", "svg"].includes(options.format)
            ? createCanvas(100, 200, options.format)
            : createCanvas(100, 200);
        JsBarcode(canvas, value, {
            format: type,
            displayValue: options.display_value,
            width: options.width,
            height: options.height,
            lineColor: options.color,
            background: options.background
        });
        switch (options.output) {
            case "buffer":
                // @ts-ignore
                return canvas.toBuffer(mimeType);
            case "base64":
                // @ts-ignore
                return canvas.toDataURL(mimeType);
        }
    } catch (error) {
        throw error;
    }
}
