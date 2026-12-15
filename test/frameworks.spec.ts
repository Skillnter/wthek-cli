import { runDetect } from "../src/core/detect.core";
import { planInit } from "../src/core/init.core";
import { createFakeIO, makeProject, optionsFor } from "./helpers";

// Projects whose framework package needs a recipe other than the obvious one
describe("framework variants", () => {
  it("picks the GraphQL Yoga recipe for a Yoga project", async () => {
    const dir = makeProject({
      dependencies: { graphql: "^16", "graphql-yoga": "^6", zod: "^4" },
    });
    const plan = await planInit(optionsFor(dir), createFakeIO());
    expect(plan.framework).toBe("graphql-yoga");
    expect(plan.otherFrameworks).toEqual([]);
    expect(plan.recipe.code).toContain("createYogaMaskError");
    expect(plan.recipeFile?.path).toBe(
      ".wthek/error-handling.graphql-yoga.zod.ts",
    );
  });

  it("refuses the oak recipe for @oakserver/oak and says to move to @oak/oak", async () => {
    const dir = makeProject({ dependencies: { "@oakserver/oak": "^14" } });
    await expect(planInit(optionsFor(dir), createFakeIO())).rejects.toThrow(
      /^@oakserver\/oak found: .*deno add jsr:@oak\/oak.* Nothing was changed; run init again after that\.$/,
    );
    await expect(
      planInit(optionsFor(dir, { framework: "oak" }), createFakeIO()),
    ).rejects.toThrow("@oakserver/oak found");
    // Another framework's recipe is not affected
    const plan = await planInit(
      optionsFor(dir, { framework: "hono" }),
      createFakeIO(),
    );
    expect(plan.framework).toBe("hono");
  });

  it("prints warnings and holds back init until they are handled", () => {
    const io = createFakeIO();
    const result = runDetect(
      optionsFor(makeProject({ dependencies: { "@oakserver/oak": "14" } }), {
        packageManager: "npm",
      }),
      io,
    );
    expect(io.logs.slice(-2)).toEqual([
      `Warning: ${result.warnings[0].message}`,
      "Run `npx @wthek/cli init` after that.",
    ]);
  });
});
