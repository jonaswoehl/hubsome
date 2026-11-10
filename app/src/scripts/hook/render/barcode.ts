import { createCanvas } from "canvas";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";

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
    /** type `QR` only: the error correction, `L`, `M` (default), `Q` or `H` */
    level?: "L" | "M" | "Q" | "H";
    /** type `QR` only: the quiet zone around the code, in modules - defaults to `4`, which scanners expect */
    margin?: number;
};

/**
 * a QR code (type `QR`), e.g. the `otpauth://` address of a two factor setup - drawn module by module on the canvas
 * the other barcodes use, so every format works the same. `width` is the size of one module in pixels (default 4)
 * and the background is white unless given, as scanners need the contrast
 */
function drawQrCode(value: string, options: RenderOptions, format: string | undefined) {
    const code = QRCode.create(value, { errorCorrectionLevel: options.level ?? "M" });
    const scale = options.width ?? 4;
    const margin = options.margin ?? 4;
    const count = code.modules.size;
    const size = (count + margin * 2) * scale;
    const canvas = format === "pdf" || format === "svg" ? createCanvas(size, size, format) : createCanvas(size, size);
    const context = canvas.getContext("2d");
    context.fillStyle = options.background ?? "white";
    context.fillRect(0, 0, size, size);
    context.fillStyle = options.color ?? "black";
    for (let row = 0; row < count; row++) {
        for (let column = 0; column < count; column++) {
            if (code.modules.get(row, column)) {
                context.fillRect((column + margin) * scale, (row + margin) * scale, scale, scale);
            }
        }
    }
    return canvas;
}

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
        const qr = type === "QR";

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
        if (!options.width && !qr) {
            options.width = 2;
        }
        if (!options.height) {
            options.height = 100;
        }
        if (!options.background && !qr) {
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
        if (qr) {
            const canvas = drawQrCode(value, options, options.format);
            // @ts-ignore
            const buffer: Buffer = canvas.toBuffer(mimeType);
            // a data url of its own - the one of node-canvas names an svg image/png, which no browser shows
            return options.output === "base64" ? `data:${mimeType};base64,${buffer.toString("base64")}` : buffer;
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
            width: options.width ?? 2,
            height: options.height,
            lineColor: options.color,
            background: options.background ?? "transparent"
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
