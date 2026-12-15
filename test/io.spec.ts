import * as readline from "readline";
import { PassThrough } from "stream";

jest.mock("readline", () => {
  const actual = jest.requireActual("readline");
  return {
    ...actual,
    createInterface: jest.fn((...args: unknown[]) =>
      actual.createInterface(...args),
    ),
  };
});
import {
  ask,
  confirmWith,
  createDefaultIO,
  runCommand,
} from "../src/utils/io.util";

describe("ask", () => {
  const streams = () => {
    const input = new PassThrough();
    const output = new PassThrough();
    let written = "";
    output.on("data", (chunk) => (written += chunk));
    return { input, output, written: () => written };
  };

  it("resolves the trimmed answer", async () => {
    const { input, output, written } = streams();
    const answer = ask("Name? ", input, output);
    input.write("  hono \n");
    await expect(answer).resolves.toBe("hono");
    expect(written()).toContain("Name? ");
  });

  it("resolves undefined when input ends without an answer", async () => {
    const { input, output } = streams();
    const answer = ask("Name? ", input, output);
    input.end();
    await expect(answer).resolves.toBeUndefined();
  });

  it("resolves undefined on Ctrl+C", async () => {
    const { input, output } = streams();
    const answer = ask("Name? ", input, output);
    const results = (readline.createInterface as jest.Mock).mock.results;
    (results[results.length - 1].value as readline.Interface).emit("SIGINT");
    await expect(answer).resolves.toBeUndefined();
  });
});

describe("confirmWith", () => {
  const answering = (answer: string | undefined) => {
    const asked: string[] = [];
    const fn = async (question: string) => {
      asked.push(question);
      return answer;
    };
    return { asked, fn };
  };

  it("shows the default in the question", async () => {
    const yes = answering("");
    await confirmWith(yes.fn, "Go?", true);
    expect(yes.asked).toEqual(["Go? (Y/n) "]);
    const no = answering("");
    await confirmWith(no.fn, "Go?", false);
    expect(no.asked).toEqual(["Go? (y/N) "]);
  });

  it.each([
    ["", true, true],
    ["", false, false],
    ["y", false, true],
    ["YES", false, true],
    ["n", true, false],
    ["maybe", true, false],
    [undefined, true, false],
  ])(
    "answer %p with default %p is %p",
    async (answer, defaultYes, expected) => {
      await expect(
        confirmWith(answering(answer).fn, "Go?", defaultYes),
      ).resolves.toBe(expected);
    },
  );
});

describe("runCommand", () => {
  it("returns the exit code", () => {
    expect(
      runCommand(process.execPath, ["-e", "process.exit(0)"], process.cwd()),
    ).toBe(0);
    expect(
      runCommand(process.execPath, ["-e", "process.exit(3)"], process.cwd()),
    ).toBe(3);
  });

  it("returns 1 when the command cannot be started", () => {
    const spy = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    expect(runCommand("wthek-no-such-command", [], process.cwd())).toBe(1);
    expect(spy).toHaveBeenCalledWith(
      expect.stringMatching(/^Could not run wthek-no-such-command:/),
    );
    spy.mockRestore();
  });

  it("returns 1 when the command is killed", () => {
    expect(
      runCommand(
        process.execPath,
        ["-e", "process.kill(process.pid, 'SIGTERM')"],
        process.cwd(),
      ),
    ).toBe(1);
  });
});

describe("createDefaultIO", () => {
  it("writes to the console", () => {
    const log = jest.spyOn(console, "log").mockImplementation(() => undefined);
    const error = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const io = createDefaultIO();
    io.log("out");
    io.error("err");
    expect(log).toHaveBeenCalledWith("out");
    expect(error).toHaveBeenCalledWith("err");
    expect(typeof io.isInteractive).toBe("boolean");
    const stdinTTY = process.stdin.isTTY;
    const stdoutTTY = process.stdout.isTTY;
    Object.defineProperty(process.stdin, "isTTY", {
      configurable: true,
      value: true,
    });
    Object.defineProperty(process.stdout, "isTTY", {
      configurable: true,
      value: true,
    });
    expect(createDefaultIO().isInteractive).toBe(true);
    Object.defineProperty(process.stdout, "isTTY", {
      configurable: true,
      value: false,
    });
    expect(createDefaultIO().isInteractive).toBe(false);
    Object.defineProperty(process.stdin, "isTTY", {
      configurable: true,
      value: stdinTTY,
    });
    Object.defineProperty(process.stdout, "isTTY", {
      configurable: true,
      value: stdoutTTY,
    });
    expect(io.runCommand).toBe(runCommand);
    log.mockRestore();
    error.mockRestore();
  });

  it("asks and confirms on stdin", async () => {
    const io = createDefaultIO();
    const answer = io.ask("Q? ");
    process.stdin.emit("data", "a\n");
    await expect(answer).resolves.toBe("a");
    const confirmed = io.confirm("Go?", true);
    process.stdin.emit("data", "\n");
    await expect(confirmed).resolves.toBe(true);
  });
});
