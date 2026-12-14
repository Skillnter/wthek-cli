import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { DEFAULT_CLI_OPTIONS } from "../src/constants";
import type { ICliIO, ICliOptions } from "../src/interfaces";

export interface IFakeIO extends ICliIO {
  answers: Array<string | undefined>;
  commands: Array<{ args: string[]; command: string; cwd: string }>;
  confirmAnswer: boolean;
  errors: string[];
  exitCode: number;
  logs: string[];
  questions: string[];
}

export const createFakeIO = (overrides: Partial<IFakeIO> = {}): IFakeIO => {
  const io: IFakeIO = {
    answers: [],
    commands: [],
    confirmAnswer: true,
    errors: [],
    exitCode: 0,
    isInteractive: true,
    logs: [],
    questions: [],
    ask: async (question) => {
      io.questions.push(question);
      return io.answers.shift();
    },
    confirm: async (question) => {
      io.questions.push(question);
      return io.confirmAnswer;
    },
    error: (message) => {
      io.errors.push(message);
    },
    log: (message) => {
      io.logs.push(message);
    },
    runCommand: (command, args, cwd) => {
      io.commands.push({ args, command, cwd });
      return io.exitCode;
    },
    ...overrides,
  };
  return io;
};

export const makeProject = (
  pkg: Record<string, unknown> | string,
  files: Record<string, string> = {},
): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wthek-cli-"));
  fs.writeFileSync(
    path.join(dir, "package.json"),
    typeof pkg === "string" ? pkg : JSON.stringify(pkg),
  );
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), content);
  }
  return dir;
};

export const optionsFor = (
  cwd: string,
  overrides: Partial<ICliOptions> = {},
): ICliOptions => ({
  ...DEFAULT_CLI_OPTIONS,
  cwd,
  ...overrides,
});

export const read = (dir: string, file: string): string =>
  fs.readFileSync(path.join(dir, file), "utf8");
