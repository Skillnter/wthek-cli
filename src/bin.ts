#!/usr/bin/env node
import { runCli } from "./cli";
import { createDefaultIO } from "./utils/io.util";

/**
 * Entrypoint of the `@wthek/cli` command (bin name `wthek`). With no command it prints the help.
 */
/* istanbul ignore next */
if (require.main === module) {
  runCli(process.argv.slice(2), createDefaultIO()).then((code) => {
    process.exitCode = code;
  });
}
