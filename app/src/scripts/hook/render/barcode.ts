import { createCanvas } from "canvas";
import JsBarcode from "jsbarcode";

type RenderOptions = {
    /** defaults to pdf */
    format?: "pdf" | "svg" | "png" | "jpg" | "jpeg";
    /** defaults to `buffer` */
    output?: "buffer" | "base64";
    /** defaults to `100` */
    height?: number;
    /** defaults to `2` */
    width?: number;
    color?: string;
    background?: string;
    /** wether to display the numbers or only the bars; defaults to true */
    display_value?: boolean;
};

export default function (
    type: string,
    value: string | number,
    options?: RenderOptions & { output: "buffer" }
): Buffer;
export default function (
    type: string,
    value: string | number,
    options?: RenderOptions & { output: "base64" }
): string;
export default function (
    type: string,
    value: string | number,
    options?: RenderOptions
): Buffer | string {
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
        if (!options.background) {
            options.background = "transparent";
        }
        if (!options.color) {
            options.color = "black";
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
        const canvas = ["pdf", "svg"].includes(options.format)
            ? createCanvas(
                  100,
                  200,
                  options.format === "pdf" || options.format === "svg"
                      ? options.format
                      : undefined
              )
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
