/**
 * The ways the CLI talks to the outside world. Passing your own implementation makes
 * `runInit` and `runDetect` usable from scripts and tests without a terminal.
 * @interface
 */
export interface ICliIO {
  /** Asks a free-text question. Resolves `undefined` when the user aborts (Ctrl+C / Ctrl+D). */
  ask(question: string): Promise<string | undefined>;
  /** Asks a yes/no question. An empty answer means `defaultYes`; aborting means no. */
  confirm(question: string, defaultYes: boolean): Promise<boolean>;
  /** Writes an error line. */
  error(message: string): void;
  /** Whether questions can be asked (stdin and stdout are terminals). */
  isInteractive: boolean;
  /** Writes an output line. */
  log(message: string): void;
  /** Runs a command in `cwd` with inherited stdio and returns its exit code. */
  runCommand(command: string, args: string[], cwd: string): number;
}
