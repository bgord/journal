import { describe, expect, test } from "bun:test";
import * as Emotions from "+emotions";
import * as Publishing from "+publishing";

const commands = Object.entries({ ...Emotions.Commands, ...Publishing.Commands }).filter(
  ([_, value]) => typeof value === "string",
);

describe("commands", () => {
  test.each(commands)("%s", (name, command) => {
    expect(command).toEqual(name);
  });
});
