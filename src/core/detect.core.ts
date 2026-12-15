import { detectProjectSetup } from "@wthek/mcp";
import { PINNED_RANGE } from "../constants";
import type { ICliIO, ICliOptions, IDetectResult } from "../interfaces";
import { detectPackageManager, readProjectManifest } from "./project.core";
import { findOutdatedPackages } from "./versions.core";

/**
 * Runs `@wthek/cli detect`: reports the framework, validator, installed @wthek packages,
 * missing recipe packages and package manager, without changing anything.
 *
 * @param {ICliOptions} options - Parsed options; `cwd` must be absolute.
 * @param {ICliIO} io - Terminal output.
 * @returns {IDetectResult} The detection result.
 *
 * @example
 * ```typescript
 * import { DEFAULT_CLI_OPTIONS, createDefaultIO, runDetect } from "@wthek/cli";
 *
 * runDetect({ ...DEFAULT_CLI_OPTIONS, cwd: process.cwd(), json: true }, createDefaultIO());
 * ```
 */
export const runDetect = (options: ICliOptions, io: ICliIO): IDetectResult => {
  const pkg = readProjectManifest(options.cwd);
  const result: IDetectResult = {
    ...detectProjectSetup(pkg),
    outdatedPackages: findOutdatedPackages(options.cwd, pkg),
    packageManager:
      options.packageManager ?? detectPackageManager(options.cwd, pkg),
  };
  if (options.json) {
    io.log(JSON.stringify(result, null, 2));
    return result;
  }
  io.log(result.summary);
  io.log(`Package manager: ${result.packageManager}`);
  if (result.frameworks.length > 0) {
    io.log(`Frameworks: ${result.frameworks.map((f) => f.name).join(", ")}`);
  }
  if (result.validators.length > 0) {
    io.log(`Validators: ${result.validators.map((v) => v.name).join(", ")}`);
  }
  io.log(
    `Installed @wthek packages: ${result.installedPackages.length > 0 ? result.installedPackages.join(", ") : "none"}`,
  );
  if (result.missingPackages.length > 0) {
    io.log(`Missing: ${result.missingPackages.join(", ")}`);
  }
  if (result.outdatedPackages.length > 0) {
    io.log(
      `On 1.x: ${result.outdatedPackages.map((o) => `${o.name} ${o.version}`).join(", ")}. \`npx @wthek/cli init\` upgrades them to ${PINNED_RANGE}.`,
    );
  }
  result.warnings.forEach((warning) => io.log(`Warning: ${warning.message}`));
  const recipe = result.recommendedRecipe;
  if (!recipe) {
    io.log(
      "Run `npx @wthek/cli init --framework <name>` to choose a framework.",
    );
  } else if (result.warnings.some((w) => w.framework === recipe.framework)) {
    io.log("Run `npx @wthek/cli init` after that.");
  } else {
    io.log("Run `npx @wthek/cli init` to set it up.");
  }
  return result;
};
