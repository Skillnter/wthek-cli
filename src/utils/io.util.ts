import { spawnSync } from "child_process";
import * as readline from "readline";
import type { ICliIO } from "../interfaces";

/**
 * Asks one question on the terminal. Resolves `undefined` if the user presses Ctrl+C or
 * Ctrl+D instead of answering.
 *
 * @param {string} question - The question text.
 * @param {NodeJS.ReadableStream} [input] - Input stream (stdin by default).
 * @param {NodeJS.WritableStream} [output] - Output stream (stdout by default).
 * @returns {Promise<string | undefined>} The trimmed answer.
 */
export const ask = (
  question: string,
  input: NodeJS.ReadableStream = process.stdin,
  output: NodeJS.WritableStream = process.stdout,
): Promise<string | undefined> =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input, output });
    let answered = false;
    rl.on("SIGINT", () => rl.close());
    rl.on("close", () => {
      if (!answered) {
        output.write("\n");
        resolve(undefined);
      }
    });
    rl.question(question, (answer) => {
      answered = true;
      rl.close();
      resolve(answer.trim());
    });
  });

/**
 * Asks a yes/no question. An empty answer means `defaultYes`; aborting means no.
 *
 * @param {(question: string) => Promise<string | undefined>} askFn - How to ask.
 * @param {string} question - The question text.
 * @param {boolean} defaultYes - The answer when the user just presses Enter.
 * @returns {Promise<boolean>} The answer.
 */
export const confirmWith = async (
  askFn: (question: string) => Promise<string | undefined>,
  question: string,
  defaultYes: boolean,
): Promise<boolean> => {
  const answer = await askFn(`${question} ${defaultYes ? "(Y/n)" : "(y/N)"} `);
  if (answer === undefined) {
    return false;
  }
  if (answer === "") {
    return defaultYes;
  }
  return /^y(es)?$/i.test(answer);
};

/**
 * Runs a command with inherited stdio. Arguments are passed as an array, never through a
 * shell parser, except on Windows where package managers are `.cmd` scripts that need one
 * (the CLI only passes fixed package names there).
 *
 * @param {string} command - The executable.
 * @param {string[]} args - Its arguments.
 * @param {string} cwd - Working directory.
 * @returns {number} The exit code (1 if it could not be started).
 */
export const runCommand = (
  command: string,
  args: string[],
  cwd: string,
): number => {
  const result = spawnSync(command, args, {
    cwd,
    shell: process.platform === "win32",
    stdio: "inherit",
  });
  if (result.error) {
    console.error(`Could not run ${command}: ${result.error.message}`);
    return 1;
  }
  return result.status ?? 1;
};

/**
 * Creates the terminal implementation of {@link ICliIO}.
 *
 * @returns {ICliIO} IO bound to process stdin/stdout/stderr.
 *
 * @example
 * ```typescript
 * import { createDefaultIO } from "@wthek/cli";
 *
 * const io = createDefaultIO();
 * io.log("hello");
 * ```
 */
export const createDefaultIO = (): ICliIO => ({
  ask: (question) => ask(question),
  confirm: (question, defaultYes) =>
    confirmWith((q) => ask(q), question, defaultYes),
  error: (message) => console.error(message),
  isInteractive: Boolean(process.stdin.isTTY && process.stdout.isTTY),
  log: (message) => console.log(message),
  runCommand,
});
