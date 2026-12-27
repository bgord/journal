import * as bg from "@bgord/bun";
import * as Emotions from "+emotions";
import type { BootstrapType } from "+infra/bootstrap";

export function registerSseHandlers({ Tools }: BootstrapType) {
  // The label has to match the segment the subscription is resolved with
  const { label } = new bg.SubjectSegmentUserStrategy();

  Tools.EventBus.on(
    Emotions.Events.ALARM_GENERATED_EVENT,
    Tools.EventHandler.handle(async (event) => {
      const subject = await new bg.SubjectApplicationResolver(
        [{ label, create: () => event.payload.userId }],
        Tools,
      ).resolve();

      await Tools.SseRegistry.emit(subject.hex.get(), event);
    }),
  );
}
