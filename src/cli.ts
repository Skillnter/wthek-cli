import * as path from "path";
import {
  DEFAULT_CLI_OPTIONS,
  MCP_EDITORS,
  PACKAGE_MANAGERS,
} from "./constants";
import { runDetect } from "./core/detect.core";
import { runInit } from "./core/init.core";
import { parsePackageManager } from "./core/project.core";
import type {
  CliCommand,
  ICliIO,
  ICliOptions,
  IParsedArgs,
  McpEditor,
} from "./interfaces";
import { VERSION } from "./version";

const COMMANDS: CliCommand[] = ["init", "detect", "help", "version"];

type BooleanOption =
  | "dryRun"
  | "force"
  | "install"
  | "json"
  | "mcp"
  | "recipe"
  | "rules"
  | "skill"
  | "upgrade"
  | "yes";

const BOOLEAN_FLAGS: Record<string, [BooleanOption, boolean]> = {
  "--dry-run": ["dryRun", true],
  "--force": ["force", true],
  "--json": ["json", true],
  "--no-install": ["install", false],
  "--no-mcp": ["mcp", false],
  "--no-recipe": ["recipe", false],
  "--no-rules": ["rules", false],
  "--no-skill": ["skill", false],
  "--upgrade": ["upgrade", true],
  "--yes": ["yes", true],
  "-y": ["yes", true],
};

const parseEditors = (value: string): McpEditor[] => {
  const names = Object.keys(MCP_EDITORS) as McpEditor[];
  return value.split(",").map((raw) => {
    const name = raw.trim().toLowerCase();
    const editor = names.find((n) => n === name);
    if (!editor) {
      throw new Error(
        `Unknown editor "${raw.trim()}". Use ${names.join(", ")}.`,
      );
    }
    return editor;
  });
};

const VALUE_SETTERS: Record<
  string,
  (options: ICliOptions, value: string, baseDir: string) => void
> = {
  "--cwd": (options, value, baseDir) => {
    options.cwd = path.resolve(baseDir, value);
  },
  "--editors": (options, value) => {
    options.editors = parseEditors(value);
  },
  "--framework": (options, value) => {
    options.framework = value;
  },
  "-f": (options, value) => {
    options.framework = value;
  },
  "--pm": (options, value) => {
    const pm = parsePackageManager(value);
    if (!pm) {
      throw new Error(
        `Unknown package manager "${value}". Use ${PACKAGE_MANAGERS.join(", ")}.`,
      );
    }
    options.packageManager = pm;
  },
  "--validator": (options, value) => {
    options.validator = value;
  },
};

const EXIT_FLAGS: Record<string, CliCommand> = {
  "--help": "help",
  "-h": "help",
  "--version": "version",
  "-v": "version",
};

const own = <T>(map: Record<string, T>, key: string): T | undefined =>
  Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined;

const splitFlag = (arg: string): [string, string | undefined] => {
  const eq = arg.indexOf("=");
  return eq > 0 && arg.indexOf("-") === 0
    ? [arg.slice(0, eq), arg.slice(eq + 1)]
    : [arg, undefined];
};

const readValue = (
  flag: string,
  inlineValue: string | undefined,
  next: string | undefined,
): string => {
  const value = inlineValue ?? next;
  if (
    value === undefined ||
    value === "" ||
    (inlineValue === undefined && value.indexOf("-") === 0)
  ) {
    throw new Error(`Option ${flag} needs a value.`);
  }
  return value;
};

const readCommand = (
  flag: string,
  current: CliCommand | undefined,
): CliCommand => {
  if (flag.indexOf("-") === 0) {
    throw new Error(
      `Unknown option "${flag}". Run "npx @wthek/cli --help" to see the options.`,
    );
  }
  if (current !== undefined || COMMANDS.indexOf(flag as CliCommand) === -1) {
    throw new Error(
      `Unknown command "${flag}". Run "npx @wthek/cli --help" to see the commands.`,
    );
  }
  return flag as CliCommand;
};

/**
 * Usage text printed by `npx @wthek/cli --help`.
 * @constant
 */
export const HELP_TEXT = `@wthek/cli ${VERSION}: set up @wthek error handling in seconds

Usage:
  npx @wthek/cli init [options]     Detect, install and configure (asks before changing anything)
  npx @wthek/cli detect [options]   Show what was detected, change nothing

Options:
  -y, --yes                Apply without asking (needed outside an interactive terminal)
      --dry-run            Show the plan, change nothing
  -f, --framework <name>   Use this framework instead of detecting it (express, fastify, hono, ...)
      --validator <name>   Use this validator instead of detecting it (zod, valibot, typebox, none)
      --pm <name>          Install with npm, pnpm, yarn, bun or deno instead of detecting it
      --cwd <dir>          Project folder (default: current folder)
      --no-install         Do not install packages
      --no-recipe          Do not write the setup file to .wthek/
      --no-rules           Do not update .cursorrules
      --no-skill           Do not copy the agent skill to .claude/skills/
      --no-mcp             Do not add the @wthek/mcp server to the editors' MCP config
      --editors <list>     MCP config for these editors: cursor, vscode, claude (default: detected)
      --force              Overwrite an existing .wthek/ setup file
      --upgrade            With --yes: upgrade @wthek, http-error-kit and http-response-status-code 1.x to ^2.0.0
      --json               Print JSON (detect only)
  -h, --help               Show this help
  -v, --version            Show the version

Examples:
  npx @wthek/cli init
  npx @wthek/cli init --yes --pm pnpm
  npx @wthek/cli init --framework hono --validator valibot --dry-run
  npx @wthek/cli detect --json
`;

/**
 * Parses the command line (without the node and script paths).
 *
 * @param {string[]} argv - Arguments, e.g. `["init", "--yes"]`.
 * @param {CliCommand} [defaultCommand] - Command used when none is given.
 * @param {string} [baseDir] - Folder that a relative `--cwd` is resolved against.
 * @returns {IParsedArgs} The command and its options.
 * @throws {Error} On unknown commands, unknown options or missing option values.
 *
 * @example
 * ```typescript
 * import { parseArgs } from "@wthek/cli";
 *
 * parseArgs(["init", "--framework=fastify", "-y"]).options.framework; // "fastify"
 * ```
 */
export const parseArgs = (
  argv: string[],
  defaultCommand: CliCommand = "help",
  baseDir: string = process.cwd(),
): IParsedArgs => {
  const options: ICliOptions = { ...DEFAULT_CLI_OPTIONS, cwd: baseDir };
  let command: CliCommand | undefined;

  for (let i = 0; i < argv.length; i++) {
    const [flag, inlineValue] = splitFlag(argv[i]);
    const exit = own(EXIT_FLAGS, flag);
    const toggle = own(BOOLEAN_FLAGS, flag);
    const setter = own(VALUE_SETTERS, flag);
    if (exit) {
      return { command: exit, options };
    }
    if (toggle && inlineValue === undefined) {
      options[toggle[0]] = toggle[1];
    } else if (setter) {
      setter(
        options,
        readValue(
          flag,
          inlineValue,
          inlineValue === undefined ? argv[++i] : undefined,
        ),
        baseDir,
      );
    } else {
      command = readCommand(flag, command);
    }
  }
  return { command: command ?? defaultCommand, options };
};

/**
 * Runs the CLI and returns the process exit code. Errors are printed, not thrown.
 *
 * @param {string[]} argv - Arguments without the node and script paths.
 * @param {ICliIO} io - Terminal input/output.
 * @param {CliCommand} [defaultCommand] - Command used when none is given (a create-wthek wrapper passes "init").
 * @returns {Promise<number>} 0 on success, 1 on failure.
 *
 * @example
 * ```typescript
 * import { createDefaultIO, runCli } from "@wthek/cli";
 *
 * process.exitCode = await runCli(["detect"], createDefaultIO());
 * ```
 */
export const runCli = async (
  argv: string[],
  io: ICliIO,
  defaultCommand: CliCommand = "help",
): Promise<number> => {
  try {
    const { command, options } = parseArgs(argv, defaultCommand);
    switch (command) {
      case "help":
        io.log(HELP_TEXT);
        break;
      case "version":
        io.log(VERSION);
        break;
      case "detect":
        runDetect(options, io);
        break;
      default:
        await runInit(options, io);
        break;
    }
    return 0;
  } catch (error: unknown) {
    io.error(`✖ ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
};
