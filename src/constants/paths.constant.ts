/**
 * Folder, relative to the project, that receives the generated setup file. TypeScript's
 * default `include` skips dot-folders, so the reference file never breaks a build.
 * @constant
 */
export const RECIPE_DIR = ".wthek";

/**
 * Rules file read by Cursor (and by other agents that follow the same convention).
 * @constant
 */
export const RULES_FILE = ".cursorrules";

/**
 * Where the wthek-error-handling skill is copied, relative to the project.
 * @constant
 */
export const SKILL_DIR = ".claude/skills/wthek-error-handling";

/**
 * First line of the managed block in the rules file. Re-running init replaces everything
 * between this line and {@link RULES_BLOCK_END}.
 * @constant
 */
export const RULES_BLOCK_START =
  "# >>> wthek: managed by `npx @wthek/cli init`; re-running init replaces this block";

/**
 * Last line of the managed block in the rules file.
 * @constant
 */
export const RULES_BLOCK_END = "# <<< wthek";

/**
 * The range every package of the 2.x line is installed with.
 * @constant
 */
export const PINNED_RANGE = "^2.0.0";
