import type * as bg from "@bgord/bun";
import type { AuthVariables } from "+infra/tools/shield-auth.strategy";

export type Config = {
  Variables: bg.TimeZoneOffsetVariables &
    bg.WeakETagVariables &
    bg.LanguageDetectorVariables &
    AuthVariables &
    bg.CorrelationVariables;
};
