import type {
  IFrameworkRecipeResult,
  IProjectSetupResult,
  SupportedFramework,
  SupportedValidator,
} from "@wthek/mcp";
import type { McpEditor, PackageManager } from "./cli-options.interface";

/**
 * What happens to one editor's MCP config: the server is added, is already there, or the
 * file cannot be parsed and is left alone.
 * @interface
 */
export interface IMcpConfigPlan {
  editor: McpEditor;
  /** Config file, relative to the project. */
  path: string;
  state: "add" | "invalid" | "present";
}

/**
 * A command to run, kept as separate arguments so nothing goes through a shell parser.
 * @interface
 */
export interface ICommand {
  args: string[];
  command: string;
}

/**
 * Everything `@wthek/cli init` is about to do, worked out before anything is changed.
 * @interface
 */
/**
 * A package of the 2.x line that the project has on 1.x.
 */
export interface IOutdatedPackage {
  name: string;
  /** Where the version was read: `node_modules`, or the range in package.json. */
  source: "installed" | "package.json";
  version: string;
}

export interface IInitPlan {
  /** Absolute project directory. */
  cwd: string;
  /** Whether the framework came from package.json (true) or from `--framework` / a prompt (false). */
  detected: boolean;
  framework: SupportedFramework;
  /** The install command, when packages are missing and installing is enabled. */
  installCommand?: ICommand;
  /** MCP config files to update, one per editor. */
  mcpConfigs?: IMcpConfigPlan[];
  /** Other frameworks found in package.json besides the chosen one. */
  otherFrameworks: SupportedFramework[];
  /** Packages of the 2.x line found on 1.x; they are upgraded with the install. */
  outdated: IOutdatedPackage[];
  packageManager: PackageManager;
  /** Recipe packages that package.json does not list yet. */
  packagesToInstall: string[];
  recipe: IFrameworkRecipeResult;
  /** The setup file to write, relative to `cwd`, and whether it already exists. */
  recipeFile?: { exists: boolean; path: string; typescript: boolean };
  /** The rules file to update, relative to `cwd`. */
  rulesFile?: string;
  /** The skill folder to write, relative to `cwd`. */
  skillDir?: string;
  validator?: SupportedValidator;
}

/**
 * Result of `runInit`.
 * @interface
 */
export interface IInitResult {
  /** Whether the plan was carried out (false for dry runs and when the user declines). */
  applied: boolean;
  /** Files written or updated, relative to the project directory. */
  filesWritten: string[];
  /** Packages that were installed. */
  installed: string[];
  plan: IInitPlan;
}

/**
 * Result of `runDetect`.
 * @interface
 */
export interface IDetectResult extends IProjectSetupResult {
  outdatedPackages: IOutdatedPackage[];
  packageManager: PackageManager;
}
