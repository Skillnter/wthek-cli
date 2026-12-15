import { INSTALL_VERBS } from "../constants";
import type { ICommand, PackageManager } from "../interfaces";

/**
 * Builds the command that adds `packages` with the given package manager. Deno gets each
 * package with the `npm:` prefix (`deno add npm:http-error-kit@^2.0.0`).
 *
 * @param {PackageManager} packageManager - The package manager to use.
 * @param {string[]} packages - Package names to add.
 * @returns {ICommand} The command and its arguments.
 *
 * @example
 * ```typescript
 * import { buildInstallCommand } from "@wthek/cli";
 *
 * buildInstallCommand("pnpm", ["@wthek/hono-middleware"]);
 * // { command: "pnpm", args: ["add", "@wthek/hono-middleware"] }
 * ```
 */
export const buildInstallCommand = (
  packageManager: PackageManager,
  packages: string[],
): ICommand => ({
  args: [
    INSTALL_VERBS[packageManager],
    ...(packageManager === "deno"
      ? packages.map((name) => `npm:${name}`)
      : packages),
  ],
  command: packageManager,
});

/**
 * Formats a command for display.
 *
 * @param {ICommand} command - The command.
 * @returns {string} The command line, e.g. `npm install http-error-kit`.
 */
export const formatCommand = (command: ICommand): string =>
  [command.command, ...command.args].join(" ");
