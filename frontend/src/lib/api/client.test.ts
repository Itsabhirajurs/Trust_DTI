import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, API_BASE_URL, api } from "./client";

const meta = {
  release: "Week 12 / 2026-11-29",
  generated_at: "2026-12-04T00:00:00Z",
  source: "test",
  request_id: "test-request",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("api client", () => {
  it("returns the typed envelope", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: {
          status: "ok",
          service: "trustdti-api",
          version: "0.1.0",
          release: meta.release,
          artifacts: [],
        },
        meta,
        warnings: [],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await api.health();

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/health`,
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(result.data.service).toBe("trustdti-api");
    expect(result.meta.request_id).toBe("test-request");
  });

  it("throws a typed error with the request id", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: "artifact_missing",
              message: "Fusion artifacts are unavailable.",
            },
            meta,
          },
          503,
          { "X-Request-ID": "error-request" },
        ),
      ),
    );

    const error = await api.fusionMetrics("random").catch((value: unknown) => value);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 503,
      code: "artifact_missing",
      requestId: "error-request",
    });
  });

  it("serialises repeated filters and posts JSON", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ data: { total: 0, items: [] }, meta }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await api.candidates({ state: ["UNCERTAIN", "ACTIVE_ONLY"] });
    expect(fetchMock.mock.calls[0][0]).toContain(
      "/api/candidates?state=UNCERTAIN&state=ACTIVE_ONLY",
    );

    await api.fusionScore({
      split: "random",
      variant: "reproduction",
      smiles: "CCO",
      sequence: "MKTAYI",
    });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: "POST",
      headers: expect.objectContaining({ "Content-Type": "application/json" }),
    });
  });
});
