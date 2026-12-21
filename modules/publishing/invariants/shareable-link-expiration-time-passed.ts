import * as bg from "@bgord/bun";
import * as tools from "@bgord/tools";

class ShareableLinkExpirationTimePassedError extends Error {}

type ShareableLinkExpirationTimePassedConfigType = {
  now: tools.Timestamp;
  createdAt?: tools.TimestampValueType;
  durationMs?: tools.DurationMsType;
};

class ShareableLinkExpirationTimePassedFactory extends bg.Invariant<ShareableLinkExpirationTimePassedConfigType> {
  passes(config: ShareableLinkExpirationTimePassedConfigType) {
    if (!config.createdAt) return false;
    if (!config.durationMs) return false;
    return tools.Timestamp.fromValueSafe(config.createdAt)
      .add(tools.Duration.Ms(config.durationMs))
      .isBefore(config.now);
  }

  message = "shareable.link.expiration.time.passed";
  error = ShareableLinkExpirationTimePassedError;
  kind = bg.InvariantFailureKind.forbidden;
}

export const ShareableLinkExpirationTimePassed = new ShareableLinkExpirationTimePassedFactory();
