import { createCanvas } from "canvas";
import JsBarcode from "jsbarcode";

/**
 * 
 * @param {object} barcodeOptions 
 * @param {string} barcodeOptions.type
 * @param {string} barcodeOptions.value
 * @param {string} barcodeOptions.format
 * @param {string} barcodeOptions.output
 * @param {boolean} barcodeOptions.display_value
 * @returns a buffer
 */
export default function(barcodeOptions) {
    try {
        // input validation
        if (!barcodeOptions.format) {
            barcodeOptions.format = "pdf"
        }
        if (typeof barcodeOptions.value !== "string") {
            barcodeOptions.value = barcodeOptions.value.toString()
        }
        if (!barcodeOptions.type) {
            throw "missing barcode type"
        }
        barcodeOptions.type = barcodeOptions.type.toUpperCase();
        if (!barcodeOptions.output) {
            barcodeOptions.output = "buffer"
        }
        if (barcodeOptions.display_value === undefined) {
            barcodeOptions.display_value = true
        }

        let mimeType;
        switch (barcodeOptions.format) {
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
                throw `unsupported output format ${barcodeOptions.format}`
        }
        const canvas = ["pdf", "svg"].includes(barcodeOptions.format) ? createCanvas(100, 200, barcodeOptions.format) : createCanvas();
        JsBarcode(canvas, barcodeOptions.value, {
            format: barcodeOptions.type,
            displayValue: barcodeOptions.display_value
        });
        switch (barcodeOptions.output) {
            case "buffer":
                return canvas.toBuffer(mimeType);
            case "base64":
                return canvas.toDataURL(mimeType)
        }
    } catch(error) {
        throw error
    }
}