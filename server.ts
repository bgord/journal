import * as bg from "@bgord/bun";
import * as tools from "@bgord/tools";
import { Hono } from "hono";
import { HTTP } from "+app";
import type * as infra from "+infra";
import { languages } from "+languages";
import * as Preferences from "+preferences";
import type { BootstrapType } from "+infra/bootstrap";
import { host, localhost } from "+infra/config";

export function createServer({ Env, Adapters, Tools }: BootstrapType) {
  const deps = { ...Adapters.System, ...Tools };

  const WeakETagExtractor = new bg.WeakETagExtractorHonoMiddleware({
    strategy: new bg.WeakETagExtractorHeaderStrategy(),
  });
  const CacheRepository = new bg.CacheRepositoryInMemoryAdapter({ type: "infinite" }, deps);
  const CacheResolver = new bg.CacheResolverReadThroughStrategy({ CacheRepository });

  const redactor = new bg.RedactorMask(bg.RedactorMask.DEFAULT_KEYS);

  const origin = [localhost, host];

  const server = new Hono<infra.Config>()
    .basePath("/api")
    .use(
      ...bg.SetupHono.essentials(
        {
          csrf: { origin },
          cors: { origin },
          httpLogger: {
            skip: [
              "/api/translations",
              "/api/profile-avatar/get",
              "/api/auth/get-session",
              new URLPattern({ pathname: "/api/auth/reset-password/:token" }),
              "/api/publishing",
              "/api/ai-usage",
            ],
          },
          I18n: { languages, strategies: [new bg.LanguageDetectorCookieStrategy("language")] },
        },
        { ...Adapters.System, ...Tools, CacheResolver },
      ),
      WeakETagExtractor.handle(),
    )
    .use(Tools.ShieldSecurity.handle());

  // Probes =================
  server.get("/liveness", ...new bg.LivenessHonoHandler().handle());
  server.get(
    "/readiness",
    Tools.ShieldRateLimit.handle(),
    Tools.ShieldTimeout.handle(),
    ...new bg.ReadinessHonoHandler({ prerequisites: Tools.Prerequisites.readiness, redactor }).handle(),
  );
  server.get(
    "/healthcheck",
    Tools.ShieldBasicAuth.handle(),
    Tools.ShieldRateLimit.handle(),
    Tools.ShieldTimeout.handle(),
    ...new bg.HealthcheckHonoHandler(
      {
        Env: Env.type,
        prerequisites: [...Tools.Prerequisites.healthcheck, ...Tools.Prerequisites.runtime],
        redactor,
      },
      {
        ...Adapters.System,
        ...Tools,
        LoggerStatsProvider: Adapters.System.Logger,
        RuntimeStatsProvider: new bg.RuntimeStatsProviderSystemAdapter(Adapters.System),
        JobQueueStatsProvider: Tools.JobQueueStatsProvider,
      },
    ).handle(),
  );
  // =============================

  // SSE
  server.get(
    "/sse",
    Tools.Auth.ShieldAuth.attach,
    Tools.Auth.ShieldAuth.verify,
    ...new bg.SseHonoHandler(
      { keepalive: tools.Duration.Seconds(5) },
      {
        resolver: new bg.SubjectRequestResolver([new bg.SubjectSegmentUserStrategy()], deps),
        registry: Tools.SseRegistry,
        HashContent: Tools.HashContent,
      },
    ).handle(),
  );

  // Emotions ====================
  const entry = new Hono();

  entry.use("*", Tools.Auth.ShieldAuth.attach, Tools.Auth.ShieldAuth.verify);
  entry.post(
    "/log",
    Tools.ShieldCaptcha.handle(),
    bg.EndpointHonoAdapter.adapt(HTTP.Emotions.LogEntry(deps)),
  );
  entry.post(
    "/time-capsule-entry/schedule",
    Tools.ShieldCaptcha.handle(),
    bg.EndpointHonoAdapter.adapt(HTTP.Emotions.ScheduleTimeCapsuleEntry(deps)),
  );
  entry.post(
    "/:entryId/reappraise-emotion",
    Tools.ShieldCaptcha.handle(),
    bg.EndpointHonoAdapter.adapt(HTTP.Emotions.ReappraiseEmotion(deps)),
  );
  entry.post(
    "/:entryId/evaluate-reaction",
    Tools.ShieldCaptcha.handle(),
    bg.EndpointHonoAdapter.adapt(HTTP.Emotions.EvaluateReaction(deps)),
  );
  entry.delete(
    "/:entryId/delete",
    Tools.ShieldCaptcha.handle(),
    bg.EndpointHonoAdapter.adapt(HTTP.Emotions.DeleteEntry(deps)),
  );
  entry.get(
    "/export-data",
    Tools.ShieldRateLimit.handle(),
    bg.EndpointHonoAdapter.adapt(HTTP.Emotions.ExportData({ ...deps, ...Adapters.Emotions })),
  );
  entry.get(
    "/export-entries",
    Tools.ShieldRateLimit.handle(),
    bg.EndpointHonoAdapter.adapt(HTTP.Emotions.ExportEntries({ ...deps, ...Adapters.Emotions })),
  );
  entry.query(
    "/list",
    bg.EndpointHonoAdapter.adapt(HTTP.Emotions.ListEntries({ ...deps, ...Adapters.Emotions })),
  );
  server.route("/entry", entry);
  // =============================

  // Shared ======================
  server.get(
    "/shared/entries/:shareableLinkId",
    bg.EndpointHonoAdapter.adapt(
      HTTP.Emotions.GetSharedEntries({
        ...deps,
        ShareableLinkAccessOHQ: Adapters.Publishing.ShareableLinkAccessOHQ,
        EntriesSharing: Adapters.Emotions.EntriesSharingOHQ,
      }),
    ),
  );

  // Weekly review ===============
  const weeklyReview = new Hono();

  weeklyReview.use("*", Tools.Auth.ShieldAuth.attach, Tools.Auth.ShieldAuth.verify);
  weeklyReview.post(
    "/:weeklyReviewId/export/email",
    Tools.ShieldCaptcha.handle(),
    Tools.ShieldRateLimit.handle(),
    bg.EndpointHonoAdapter.adapt(HTTP.Emotions.ExportWeeklyReviewByEmail(deps)),
  );
  weeklyReview.get(
    "/:weeklyReviewId/export/download",
    Tools.ShieldRateLimit.handle(),
    bg.EndpointHonoAdapter.adapt(
      HTTP.Emotions.DownloadWeeklyReview({ ...Adapters.System, ...Adapters.Emotions }),
    ),
  );
  server.route("/weekly-review", weeklyReview);
  // =============================

  // Publishing ==================
  const publishing = new Hono();

  publishing.use("*", Tools.Auth.ShieldAuth.attach, Tools.Auth.ShieldAuth.verify);
  publishing.get(
    "/links/list",
    bg.EndpointHonoAdapter.adapt(
      HTTP.Publishing.ListShareableLinks({ ...Adapters.System, ...Adapters.Publishing }),
    ),
  );
  publishing.post(
    "/link/create",
    Tools.ShieldCaptcha.handle(),
    Tools.ShieldRateLimit.handle(),
    bg.EndpointHonoAdapter.adapt(HTTP.Publishing.CreateShareableLink(deps)),
  );
  publishing.post(
    "/link/:shareableLinkId/revoke",
    Tools.ShieldCaptcha.handle(),
    bg.EndpointHonoAdapter.adapt(HTTP.Publishing.RevokeShareableLink(deps)),
  );
  publishing.post(
    "/link/:shareableLinkId/hide",
    Tools.ShieldCaptcha.handle(),
    bg.EndpointHonoAdapter.adapt(HTTP.Publishing.HideShareableLink(Adapters.Publishing)),
  );
  server.route("/publishing", publishing);
  // =============================

  //Translations =================
  server.get("/translations", ...new bg.TranslationsHonoHandler(languages, Tools).handle());
  // =============================

  //Preferences =================
  server.post(
    "/preferences/user-language/update",
    Tools.Auth.ShieldAuth.attach,
    Tools.ShieldCaptcha.handle(),
    Tools.Auth.ShieldAuth.verify,
    bg.EndpointHonoAdapter.adapt(bg.Preferences.HTTP.UpdateUserLanguage(deps)),
  );
  server.post(
    "/preferences/profile-avatar/update",
    Tools.Auth.ShieldAuth.attach,
    Tools.ShieldCaptcha.handle(),
    Tools.Auth.ShieldAuth.verify,
    new bg.FileUploaderHonoMiddleware(
      {
        field: "file",
        MimeRegistry: Preferences.VO.ProfileAvatar.MimeRegistry,
        maxSize: Preferences.VO.ProfileAvatar.MaxSize,
      },
      { FileTypeDetector: new bg.FileTypeDetectorMagicBytesStrategy() },
    ).handle(),
    bg.EndpointHonoAdapter.adapt(bg.Preferences.HTTP.UpdateProfileAvatar(deps)),
  );
  server.get(
    "/profile-avatar/get",
    Tools.Auth.ShieldAuth.attach,
    Tools.Auth.ShieldAuth.verify,
    bg.EndpointHonoAdapter.adapt(
      bg.Preferences.HTTP.GetProfileAvatar(Preferences.VO.ProfileAvatar, Adapters.System),
    ),
  );
  server.delete(
    "/preferences/profile-avatar",
    Tools.Auth.ShieldAuth.attach,
    Tools.Auth.ShieldAuth.verify,
    Tools.ShieldCaptcha.handle(),
    bg.EndpointHonoAdapter.adapt(bg.Preferences.HTTP.RemoveProfileAvatar(deps)),
  );
  // =============================

  // AI ==========================
  server.get(
    "/ai-usage-today/get",
    Tools.Auth.ShieldAuth.attach,
    Tools.Auth.ShieldAuth.verify,
    bg.EndpointHonoAdapter.adapt(HTTP.AI.GetAiUsageToday({ ...Adapters.System, ...Adapters.AI })),
  );
  // =============================

  // History =====================
  server.get(
    "/history/:subject/list",
    Tools.Auth.ShieldAuth.attach,
    Tools.Auth.ShieldAuth.verify,
    bg.EndpointHonoAdapter.adapt(
      HTTP.History.HistoryList({
        ...Adapters.System,
        HistoryReader: Adapters.History.HistoryReader,
        EntrySnapshot: Adapters.Emotions.EntrySnapshot,
      }),
    ),
  );
  // =============================

  // Dashboard ===================
  server.get(
    "/dashboard/get",
    Tools.Auth.ShieldAuth.attach,
    Tools.Auth.ShieldAuth.verify,
    bg.EndpointHonoAdapter.adapt(HTTP.GetDashboard({ ...Adapters.System, ...Adapters.Emotions })),
  );
  // =============================

  // Auth ========================
  server.on(["POST", "GET"], "/auth/*", async (c) => {
    const response = await Tools.Auth.config.handler(c.req.raw);

    if (
      c.req.method === "POST" &&
      c.req.path === "/api/auth/sign-out" &&
      [200, 302].includes(response.status)
    ) {
      return c.redirect("/public/login.html");
    }

    return response;
  });
  // =============================

  server.onError(HTTP.ErrorHandler.handle(Adapters.System));

  return server;
}
