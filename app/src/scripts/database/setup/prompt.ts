import readline from "readline/promises";

/**
 * asks a question in the terminal until it is answered with y or n - false without an interactive terminal (after
 * `notInteractive` is shown) and for ctrl+c or ctrl+d instead of an answer
 */
export async function confirm(question: string, notInteractive: string): Promise<boolean> {
    if (!process.stdin.isTTY) {
        console.log(notInteractive);
        return false;
    }
    const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
        while (true) {
            const answer = (await prompt.question(`${question} (y/n) `)).trim().toLowerCase();
            switch (answer) {
                case "y":
                    return true;
                case "n":
                    return false;
            }
        }
    } catch (error) {
        // ctrl+c or ctrl+d instead of an answer
        if ((error as { code?: string })?.code === "ABORT_ERR") {
            console.log();
            return false;
        }
        throw error;
    } finally {
        prompt.close();
    }
}
