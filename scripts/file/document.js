import puppeteer from "puppeteer";
import url from "url";
const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

function htmlToPdf(html) {
    return new Promise(async function(resolve, reject) {
        try {
            let html = `
                <html>
                    <head>
                        <title>Testtitel</title>
                    </head>
                    <body>
                        <h1 class="test">Überschrift 1</h1>
                        <p>Ein kleiner Text.</p>
                    </body>
                </html>
            `
            const browser = await puppeteer.launch();
            const page = await browser.newPage();
            await page.setContent(html, {
                waitUntil: "domcontentloaded"
            });
            await page.addStyleTag({
                content: `
                    .test {
                        background-color: red;
                        padding: 1rem;
                    }
                `
            })
            let buffer = await page.pdf({
                format: "A4",
                printBackground: true
            })
            await browser.close();
            resolve(buffer)
        } catch(error) {

        }
    })
}

export {htmlToPdf}