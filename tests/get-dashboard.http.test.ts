import { describe, expect, spyOn, test } from "bun:test";
import { bootstrap } from "+infra/bootstrap";
import { createServer } from "../server";
import * as mocks from "./mocks";
import * as testcases from "./testcases";

const url = "/api/dashboard/get";

describe(`GET ${url}`, async () => {
  const di = await bootstrap();
  const server = createServer(di);

  test("validation - AccessDeniedAuthShieldError", async () => {
    const response = await server.request(url, { method: "GET" }, mocks.ip);

    await testcases.assertAuthResponse(response);
  });

  test("happy path", async () => {
    using spies = new DisposableStack();
    spies.use(spyOn(di.Tools.Auth.config.api, "getSession").mockResolvedValue(mocks.auth));
    spies.use(spyOn(di.Adapters.Emotions.DashboardQuery, "get").mockResolvedValue(mocks.dashboard));
    spies.use(
      spyOn(di.Adapters.Emotions.WeeklyReviewExportQuery, "listFull").mockResolvedValue([
        mocks.weeklyReviewFull,
        mocks.weeklyReviewFullSkipped,
      ]),
    );

    const response = await server.request(url, { method: "GET" }, mocks.ip);
    const json = await response.json();

    expect(response.status).toEqual(200);
    expect(json).toEqual({
      heatmap: [
        { t: 1, c: "600" },
        { t: 0, c: "400" },
        { t: 0, c: "200" },
      ],
      alarms: {
        inactivity: [
          {
            id: mocks.alarmId,
            generatedAt: "2025/01/01 00:00",
            inactivityDays: 7,
            advice: "You should do something",
          },
        ],
        entry: [
          {
            id: mocks.alarmId,
            generatedAt: "2025/01/01 00:00",
            name: "NEGATIVE_EMOTION_EXTREME_INTENSITY_ALARM",
            advice: "You should do something",
            emotionLabel: "anger",
          },
        ],
      },
      entries: {
        counts: { today: 1, lastWeek: 2, allTime: 3 },
        top: {
          reactions: [
            {
              id: mocks.entryId,
              reactionDescription: "Went for a walk",
              reactionType: "reappraisal",
              reactionEffectiveness: 4,
            },
          ],
          emotions: {
            today: [{ id: mocks.entryId, emotionLabel: "joy", hits: 1 }],
            lastWeek: [{ id: mocks.entryId, emotionLabel: "joy", hits: 2 }],
            allTime: [{ id: mocks.entryId, emotionLabel: "joy", hits: 3 }],
          },
        },
      },
      weeklyReviews: [
        {
          ...mocks.weeklyReviewFull,
          weekStart: "2024/12/30",
          weekEnd: "2025/01/05",
          actions: { export: true },
        },
        {
          ...mocks.weeklyReviewFullSkipped,
          weekStart: "2024/12/30",
          weekEnd: "2025/01/05",
          actions: { export: false },
        },
      ],
    });
  });
});
