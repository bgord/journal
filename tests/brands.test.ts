import { describe, expect, test } from "bun:test";
import { QuotaLimit } from "+ai";
import * as Emotions from "+emotions";
import * as Publishing from "+publishing";

const {
  AlarmGeneratedAt: _alarmGeneratedAt,
  EntryFinishedAt: _entryFinishedAt,
  EntryStartedAt: _entryStartedAt,
  ...EmotionsVO
} = Emotions.VO;

const brands = Object.entries({ ...EmotionsVO, ...Publishing.VO, QuotaLimit }).flatMap(([name, value]) =>
  value instanceof Object && "pipe" in value
    ? value.pipe.filter((action) => action.type === "brand").map((action) => [name, action.name])
    : [],
);

describe("brands", () => {
  test.each(brands)("%s", (name, brand) => {
    expect(brand).toEqual(name);
  });
});
