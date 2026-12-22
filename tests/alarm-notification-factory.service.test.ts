import { describe, expect, spyOn, test } from "bun:test";
import * as bg from "@bgord/bun";
import * as v from "valibot";
import * as Emotions from "+emotions";
import { languages } from "+languages";
import { bootstrap } from "+infra/bootstrap";
import * as mocks from "./mocks";

describe("AlarmNotificationFactory", async () => {
  const di = await bootstrap();

  test("entry - missing snapshot", async () => {
    using _ = spyOn(di.Adapters.Emotions.EntrySnapshot, "getById").mockResolvedValue(undefined);

    const result = await new Emotions.Services.AlarmNotificationFactory(
      di.Adapters.Emotions.EntrySnapshot,
      languages.supported.en,
    ).create(mocks.entryDetection, mocks.advice);

    expect(result).toEqual(null);
  });

  test("entry - en", async () => {
    using _ = spyOn(di.Adapters.Emotions.EntrySnapshot, "getById").mockResolvedValue(mocks.partialEntry);

    const result = await new Emotions.Services.AlarmNotificationFactory(
      di.Adapters.Emotions.EntrySnapshot,
      languages.supported.en,
    ).create(mocks.entryDetection, mocks.advice);

    expect(result).toEqual({
      subject: v.parse(bg.MailerSubject, "JOURNAL - emotional advice"),
      html: v.parse(bg.MailerContentHtml, `Advice for emotion entry: anger: ${mocks.advice.get()}`),
    });
  });

  test("entry - pl", async () => {
    using _ = spyOn(di.Adapters.Emotions.EntrySnapshot, "getById").mockResolvedValue(mocks.partialEntry);

    const result = await new Emotions.Services.AlarmNotificationFactory(
      di.Adapters.Emotions.EntrySnapshot,
      languages.supported.pl,
    ).create(mocks.entryDetection, mocks.advice);

    expect(result).toEqual({
      subject: v.parse(bg.MailerSubject, "JOURNAL - porada emocjonalna"),
      html: v.parse(bg.MailerContentHtml, `Porada dla emocji: anger: ${mocks.advice.get()}`),
    });
  });

  test("inactivity - en", async () => {
    const result = await new Emotions.Services.AlarmNotificationFactory(
      di.Adapters.Emotions.EntrySnapshot,
      languages.supported.en,
    ).create(mocks.inactivityDetection, mocks.advice);

    expect(result).toEqual({
      subject: v.parse(bg.MailerSubject, "JOURNAL - inactivity advice"),
      html: v.parse(
        bg.MailerContentHtml,
        `Inactive for ${mocks.inactivityTrigger.inactivityDays} days, advice: ${mocks.advice.get()}`,
      ),
    });
  });

  test("inactivity - pl", async () => {
    const result = await new Emotions.Services.AlarmNotificationFactory(
      di.Adapters.Emotions.EntrySnapshot,
      languages.supported.pl,
    ).create(mocks.inactivityDetection, mocks.advice);

    expect(result).toEqual({
      subject: v.parse(bg.MailerSubject, "JOURNAL - porada dla braku aktywności"),
      html: v.parse(
        bg.MailerContentHtml,
        `Brak aktywności przez ${mocks.inactivityTrigger.inactivityDays} dni, porada: ${mocks.advice.get()}`,
      ),
    });
  });

  test("unknown type", async () => {
    await expect(
      async () =>
        await new Emotions.Services.AlarmNotificationFactory(
          di.Adapters.Emotions.EntrySnapshot,
          languages.supported.en,
          // @ts-expect-error Changed schema assertion
        ).create(new Emotions.VO.AlarmDetection("unknown", "unknown"), mocks.advice),
    ).toThrow("alarm.notification.factory.error.unknown.trigger");
  });
});
