import { describe, expect, spyOn, test } from "bun:test";
import { bootstrap } from "+infra/bootstrap";
import { createServer } from "../server";
import * as mocks from "./mocks";
import * as testcases from "./testcases";

const url = "/api/entry/export-data";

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
    spies.use(
      spyOn(di.Adapters.Emotions.EntrySnapshot, "getAllForUser").mockResolvedValue([mocks.fullEntry]),
    );
    spies.use(spyOn(di.Adapters.Emotions.AlarmDirectory, "listForUser").mockResolvedValue([mocks.alarm]));

    const response = await server.request(url, { method: "GET" }, mocks.ip);

    expect(response.status).toEqual(200);
    expect(response.headers.get("content-type")).toEqual("application/zip");
    expect(response.headers.get("content-disposition")).toEqual(
      `attachment; filename="export-${mocks.T0}.zip"`,
    );

    const files = await new Bun.Archive(await response.bytes(), { format: "zip" }).files();

    expect([...files.keys()]).toEqual([`entry-export-${mocks.T0}.csv`, `alarm-export-${mocks.T0}.csv`]);
  });
});
