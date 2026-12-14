import * as fs from "fs";
import * as path from "path";
import {
  detectProjectSetup,
  getFrameworkRecipe,
  listSupportedIntegrations,
  resolveFramework,
  resolveValidator,
  type IProjectSetupResult,
  type SupportedFramework,
  type SupportedValidator,
} from "@wthek/mcp";
import { installSkill } from "@wthek/error-handling";
import {
  MCP_EDITORS,
  MCP_PACKAGE,
  MCP_SERVER_NAME,
  PINNED_RANGE,
  RULES_FILE,
  SKILL_DIR,
} from "../constants";
import type {
  ICliIO,
  ICliOptions,
  IDetectResult,
  IInitPlan,
  IInitResult,
  IMcpConfigPlan,
} from "../interfaces";
import { renderRulesBlock, upsertRulesBlock } from "./agent-rules.core";
import { describeTarget, joinList } from "./labels.core";
import {
  detectEditors,
  mcpServerEntry,
  planMcpConfig,
  writeMcpConfig,
} from "./mcp-config.core";
import { buildInstallCommand, formatCommand } from "./package-manager.core";
import {
  detectPackageManager,
  readDependencyNames,
  readProjectManifest,
  usesTypeScript,
} from "./project.core";
import { recipeFilePath, renderRecipeFile } from "./recipe-file.core";
import { findOutdatedPackages, pinPackage } from "./versions.core";

const supportedFrameworkNames = (): string =>
  listSupportedIntegrations()
    .frameworks.map((f) => f.name)
    .join(", ");

const supportedValidatorNames = (): string =>
  listSupportedIntegrations()
    .validators.map((v) => v.name)
    .join(", ");

const toFramework = (input: string): SupportedFramework => {
  const framework = resolveFramework(input);
  if (!framework) {
    throw new Error(
      `Unknown framework "${input}". Supported: ${supportedFrameworkNames()}.`,
    );
  }
  return framework;
};

/**
 * Picks the framework: the --framework flag, then detection, then (in a terminal) a question.
 */
const chooseFramework = async (
  options: ICliOptions,
  setup: IProjectSetupResult,
  io: ICliIO,
): Promise<{ detected: boolean; framework: SupportedFramework }> => {
  if (options.framework) {
    return { detected: false, framework: toFramework(options.framework) };
  }
  if (setup.recommendedRecipe) {
    return { detected: true, framework: setup.recommendedRecipe.framework };
  }
  const hint = `Supported: ${supportedFrameworkNames()}.`;
  if (!io.isInteractive || options.yes) {
    throw new Error(
      `No supported framework found in package.json or deno.json. Pass --framework <name>. ${hint}`,
    );
  }
  const answer = await io.ask(
    `No supported framework found in package.json or deno.json. ${hint}\nWhich framework does this project use? `,
  );
  if (!answer) {
    throw new Error("Cancelled. Nothing was changed.");
  }
  return { detected: false, framework: toFramework(answer) };
};

/**
 * Picks the validator: the --validator flag ("none" for no validator), then detection.
 */
const chooseValidator = (
  options: ICliOptions,
  setup: IProjectSetupResult,
): SupportedValidator | undefined => {
  if (!options.validator) {
    return setup.validators[0]?.name;
  }
  if (options.validator.toLowerCase() === "none") {
    return undefined;
  }
  const validator = resolveValidator(options.validator);
  if (!validator) {
    throw new Error(
      `Unknown validator "${options.validator}". Supported: ${supportedValidatorNames()}, or none.`,
    );
  }
  return validator;
};

/**
 * Works out everything `@wthek/cli init` would do, without changing anything.
 *
 * @param {ICliOptions} options - Parsed options; `cwd` must be absolute.
 * @param {ICliIO} io - Used to ask for the framework when it cannot be detected.
 * @returns {Promise<IInitPlan>} The plan.
 * @throws {Error} If there is no usable package.json or the framework/validator is unknown.
 *
 * @example
 * ```typescript
 * import { DEFAULT_CLI_OPTIONS, createDefaultIO, planInit } from "@wthek/cli";
 *
 * const plan = await planInit({ ...DEFAULT_CLI_OPTIONS, cwd: process.cwd() }, createDefaultIO());
 * plan.packagesToInstall; // ["@wthek/fastify-middleware", "http-error-kit", "@wthek/zod-transformer"]
 * ```
 */
export const planInit = async (
  options: ICliOptions,
  io: ICliIO,
): Promise<IInitPlan> => {
  const { cwd } = options;
  const pkg = readProjectManifest(cwd);
  const setup = detectProjectSetup(pkg);
  const { detected, framework } = await chooseFramework(options, setup, io);
  const validator = chooseValidator(options, setup);
  const recipe = getFrameworkRecipe(framework, validator);

  const dependencies = readDependencyNames(pkg);
  const outdated = findOutdatedPackages(cwd, pkg);
  const missing = recipe.packages.filter((p) => dependencies.indexOf(p) === -1);
  // Missing recipe packages, then the 1.x packages to upgrade
  const packagesToInstall = [
    ...missing,
    ...outdated
      .map((o) => o.name)
      .filter((name) => missing.indexOf(name) === -1),
  ];
  const packageManager =
    options.packageManager ?? detectPackageManager(cwd, pkg);

  const plan: IInitPlan = {
    cwd,
    detected,
    framework,
    otherFrameworks: setup.frameworks
      .map((f) => f.name)
      .filter((name) => name !== framework),
    outdated,
    packageManager,
    packagesToInstall,
    recipe,
    validator,
  };
  if (options.install && packagesToInstall.length > 0) {
    plan.installCommand = buildInstallCommand(
      packageManager,
      packagesToInstall.map(pinPackage),
    );
  }
  if (options.recipe) {
    const file = recipeFilePath(recipe);
    plan.recipeFile = {
      exists: fs.existsSync(path.join(cwd, file)),
      path: file,
      typescript: usesTypeScript(cwd, pkg),
    };
  }
  if (options.rules) {
    plan.rulesFile = RULES_FILE;
  }
  if (options.skill) {
    plan.skillDir = SKILL_DIR;
  }
  if (options.mcp) {
    const editors =
      options.editors ?? detectEditors(cwd, options.rules ? ["cursor"] : []);
    plan.mcpConfigs = editors.map((editor) => planMcpConfig(cwd, editor));
  }
  return plan;
};

const UPGRADE_GUIDE = `${SKILL_DIR}/references/upgrading.md`;

/**
 * Refuses to apply a plan that would leave or upgrade 1.x packages without consent.
 * Interactive runs ask (the question names the upgrade); `--yes` needs `--upgrade`.
 */
const checkOutdated = (plan: IInitPlan, options: ICliOptions): void => {
  if (plan.outdated.length === 0) {
    return;
  }
  const list = plan.outdated.map((o) => `${o.name} ${o.version}`).join(", ");
  if (!plan.installCommand) {
    throw new Error(
      `Found 1.x packages: ${list}. @wthek/cli sets up the 2.x line only, and --no-install leaves them on 1.x. Upgrade them to ${PINNED_RANGE}, or re-run without --no-install.`,
    );
  }
  if (options.yes && !options.upgrade) {
    throw new Error(
      `Found 1.x packages: ${list}. @wthek/cli sets up the 2.x line only. Re-run with --upgrade to upgrade them to ${PINNED_RANGE} (code may need changes; see ${UPGRADE_GUIDE} after init), or without --yes to be asked.`,
    );
  }
};

const mcpConfigsToAdd = (plan: IInitPlan) =>
  (plan.mcpConfigs ?? []).filter((config) => config.state === "add");

/**
 * The confirmation question, e.g. "Detected Fastify + Zod. Install
 * @wthek/fastify-middleware, http-error-kit and @wthek/zod-transformer with cursor rules?"
 */
const writesRecipe = (plan: IInitPlan, force: boolean): boolean =>
  Boolean(plan.recipeFile && (!plan.recipeFile.exists || force));

const listExtras = (plan: IInitPlan, force: boolean): string[] => {
  const extras: string[] = [];
  if (writesRecipe(plan, force)) {
    extras.push("a setup file");
  }
  if (plan.rulesFile) {
    extras.push("cursor rules");
  }
  if (plan.skillDir) {
    extras.push("the agent skill");
  }
  const mcpEditors = mcpConfigsToAdd(plan).map(
    (c) => MCP_EDITORS[c.editor].label,
  );
  if (mcpEditors.length > 0) {
    extras.push(`the MCP server for ${joinList(mcpEditors)}`);
  }
  return extras;
};

const listVerbs = (plan: IInitPlan): string => {
  const upgrades = plan.outdated.map((o) => o.name);
  const installs = plan.packagesToInstall.filter(
    (name) => upgrades.indexOf(name) === -1,
  );
  const verbs = [
    ...(upgrades.length > 0
      ? [`upgrade ${joinList(upgrades)} to ${PINNED_RANGE}`]
      : []),
    ...(installs.length > 0 ? [`install ${joinList(installs)}`] : []),
  ];
  return joinList(verbs).replace(/^./, (c) => c.toUpperCase());
};

const buildQuestion = (plan: IInitPlan, force: boolean): string => {
  const target = describeTarget(plan.framework, plan.validator);
  const headline = plan.detected ? `Detected ${target}.` : `Using ${target}.`;
  const extras = listExtras(plan, force);
  const action = plan.installCommand
    ? `${listVerbs(plan)}${extras.length > 0 ? ` with ${joinList(extras)}` : ""}`
    : `Add ${joinList(extras)}`;
  return `${headline} ${action}?`;
};

/**
 * Lists the plan as bullet lines.
 */
const installLine = (plan: IInitPlan): string => {
  if (plan.installCommand) {
    return `• Run: ${formatCommand(plan.installCommand)}`;
  }
  return plan.packagesToInstall.length > 0
    ? `• Skip install (--no-install). Missing: ${plan.packagesToInstall.join(", ")}`
    : "• All recipe packages are already installed.";
};

const MCP_LINES: Record<
  IMcpConfigPlan["state"],
  (config: IMcpConfigPlan, label: string) => string
> = {
  add: (config, label) =>
    `• Add the ${MCP_SERVER_NAME} MCP server to ${config.path} (${label})`,
  present: (config, label) =>
    `• Keep ${config.path} (${label}): it already has the ${MCP_SERVER_NAME} MCP server`,
  invalid: (config, label) =>
    `• Skip ${config.path} (${label}): it is not plain JSON, so it is left alone`,
};

const fileLines = (plan: IInitPlan, force: boolean): string[] => {
  const lines: string[] = [];
  if (plan.recipeFile) {
    lines.push(
      writesRecipe(plan, force)
        ? `• Write ${plan.recipeFile.path}`
        : `• Keep ${plan.recipeFile.path} (it exists; --force overwrites it)`,
    );
  }
  if (plan.rulesFile) {
    lines.push(`• Add the WTHek rules block to ${plan.rulesFile}`);
  }
  if (plan.skillDir) {
    lines.push(`• Copy the wthek-error-handling skill to ${plan.skillDir}/`);
  }
  return lines;
};

const describePlan = (plan: IInitPlan, force: boolean): string[] => {
  const lines: string[] = [];
  if (plan.otherFrameworks.length > 0) {
    lines.push(
      `Also found ${plan.otherFrameworks.join(", ")}. Run with --framework <name> to set up one of those instead.`,
    );
  }
  if (plan.outdated.length > 0) {
    lines.push(
      `• Upgrade from 1.x to ${PINNED_RANGE}: ${plan.outdated.map((o) => `${o.name} ${o.version}`).join(", ")}. Code may need changes; see ${UPGRADE_GUIDE}`,
    );
  }
  lines.push(installLine(plan), ...fileLines(plan, force));
  for (const config of plan.mcpConfigs ?? []) {
    lines.push(
      MCP_LINES[config.state](config, MCP_EDITORS[config.editor].label),
    );
  }
  return lines;
};

const hasWork = (plan: IInitPlan, force: boolean): boolean =>
  Boolean(
    plan.installCommand ||
    writesRecipe(plan, force) ||
    plan.rulesFile ||
    plan.skillDir ||
    mcpConfigsToAdd(plan).length > 0,
  );

/**
 * Stops on a dry run, a refused 1.x upgrade or a "no" answer. Returns true when the plan may be applied.
 */
const mayApply = async (
  plan: IInitPlan,
  options: ICliOptions,
  io: ICliIO,
): Promise<boolean> => {
  if (options.dryRun) {
    if (plan.outdated.length > 0) {
      io.log(
        "Applying it needs your confirmation, or --yes --upgrade, because it upgrades 1.x packages.",
      );
    }
    io.log("Dry run: nothing was changed.");
    return false;
  }
  checkOutdated(plan, options);
  if (options.yes) {
    return true;
  }
  if (!io.isInteractive) {
    throw new Error(
      "Not an interactive terminal. Re-run with --yes to apply the setup, or --dry-run to preview it.",
    );
  }
  // Upgrading from 1.x can need code changes, so it is never the default answer
  if (
    !(await io.confirm(
      buildQuestion(plan, options.force),
      plan.outdated.length === 0,
    ))
  ) {
    io.log("Cancelled. Nothing was changed.");
    return false;
  }
  return true;
};

const install = (plan: IInitPlan, io: ICliIO, result: IInitResult): void => {
  if (!plan.installCommand) {
    return;
  }
  const { args, command } = plan.installCommand;
  const code = io.runCommand(command, args, plan.cwd);
  if (code !== 0) {
    throw new Error(
      `${formatCommand(plan.installCommand)} failed (exit code ${code}). Nothing else was changed.`,
    );
  }
  result.installed = plan.packagesToInstall;
  io.log(`✔ Installed ${joinList(plan.packagesToInstall.map(pinPackage))}`);
};

const writeRecipe = (
  plan: IInitPlan,
  force: boolean,
  io: ICliIO,
  result: IInitResult,
): void => {
  if (!plan.recipeFile || !writesRecipe(plan, force)) {
    return;
  }
  const written = plan.recipeFile.path;
  const target = path.join(plan.cwd, written);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(
    target,
    renderRecipeFile(
      plan.recipe,
      plan.packageManager,
      plan.recipeFile.typescript,
    ),
  );
  result.filesWritten.push(written);
  io.log(`✔ Wrote ${written}`);
};

const writeRules = (plan: IInitPlan, io: ICliIO, result: IInitResult): void => {
  if (!plan.rulesFile) {
    return;
  }
  const target = path.join(plan.cwd, plan.rulesFile);
  const existing = fs.existsSync(target)
    ? fs.readFileSync(target, "utf8")
    : undefined;
  const skillInstalled = fs.existsSync(
    path.join(plan.cwd, SKILL_DIR, "SKILL.md"),
  );
  const block = renderRulesBlock(plan.recipe, {
    recipeFile: plan.recipeFile?.path,
    mcp: (plan.mcpConfigs ?? []).some((config) => config.state !== "invalid"),
    skillDir: skillInstalled ? SKILL_DIR : undefined,
  });
  fs.writeFileSync(target, upsertRulesBlock(existing, block));
  result.filesWritten.push(plan.rulesFile);
  io.log(`✔ Updated ${plan.rulesFile}`);
};

const nextSteps = (plan: IInitPlan): string[] => {
  const steps = plan.recipe.instructions
    .slice(1)
    .map((step) => step.replace(/^\d+\.\s*/, ""));
  if (!plan.installCommand && plan.packagesToInstall.length > 0) {
    steps.unshift(
      `Install the missing packages: ${formatCommand(
        buildInstallCommand(
          plan.packageManager,
          plan.packagesToInstall.map(pinPackage),
        ),
      )}`,
    );
  }
  for (const config of (plan.mcpConfigs ?? []).filter(
    (c) => c.state === "invalid",
  )) {
    steps.push(
      `Add the MCP server to ${config.path} by hand, under "${MCP_EDITORS[config.editor].key}": "${MCP_SERVER_NAME}": ${JSON.stringify(mcpServerEntry(config.editor))}`,
    );
  }
  const connected = mcpConfigsToAdd(plan).map(
    (c) => MCP_EDITORS[c.editor].label,
  );
  if (connected.length > 0) {
    steps.push(
      `Enable the "${MCP_SERVER_NAME}" MCP server in ${joinList(connected)} when asked. It runs \`npx ${MCP_PACKAGE}\`; nothing is added to package.json.`,
    );
  }
  return steps;
};

/**
 * Runs `@wthek/cli init`: detects the setup, shows the plan, asks for confirmation and then
 * installs packages, writes the setup file, updates `.cursorrules` and copies the skill.
 *
 * @param {ICliOptions} options - Parsed options; `cwd` must be absolute.
 * @param {ICliIO} io - Terminal input/output.
 * @returns {Promise<IInitResult>} What was planned and what was done.
 * @throws {Error} When the project cannot be set up or installing fails.
 *
 * @example
 * ```typescript
 * import { DEFAULT_CLI_OPTIONS, createDefaultIO, runInit } from "@wthek/cli";
 *
 * await runInit({ ...DEFAULT_CLI_OPTIONS, cwd: process.cwd(), yes: true }, createDefaultIO());
 * ```
 */
export const runInit = async (
  options: ICliOptions,
  io: ICliIO,
): Promise<IInitResult> => {
  const plan = await planInit(options, io);
  const result: IInitResult = {
    applied: false,
    filesWritten: [],
    installed: [],
    plan,
  };

  io.log(
    `${plan.detected ? "Detected" : "Using"} ${describeTarget(plan.framework, plan.validator)}.`,
  );
  describePlan(plan, options.force).forEach((line) => io.log(line));

  if (!hasWork(plan, options.force)) {
    io.log("Nothing to do.");
    return result;
  }
  if (!(await mayApply(plan, options, io))) {
    return result;
  }

  install(plan, io, result);
  writeRecipe(plan, options.force, io, result);
  if (plan.skillDir) {
    installSkill({ dest: path.join(plan.cwd, plan.skillDir) });
    result.filesWritten.push(`${plan.skillDir}/`);
    io.log(`✔ Copied the agent skill to ${plan.skillDir}/`);
  }
  for (const config of mcpConfigsToAdd(plan)) {
    writeMcpConfig(plan.cwd, config.editor);
    result.filesWritten.push(config.path);
    io.log(`✔ Added the ${MCP_SERVER_NAME} MCP server to ${config.path}`);
  }
  writeRules(plan, io, result);

  result.applied = true;
  io.log("");
  io.log("Next steps:");
  if (plan.recipeFile) {
    io.log(`  The verified setup is in ${plan.recipeFile.path}.`);
  }
  nextSteps(plan).forEach((step, index) => io.log(`  ${index + 1}. ${step}`));
  return result;
};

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
  io.log(
    result.recommendedRecipe
      ? "Run `npx @wthek/cli init` to set it up."
      : "Run `npx @wthek/cli init --framework <name>` to choose a framework.",
  );
  return result;
};
