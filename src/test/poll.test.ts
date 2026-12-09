import { afterEach, describe, expect, it, vi } from "vitest";
import { data } from "@/lib/unravel/data";
import { flushPolls, scoreOf, sendPoll, type StartPoll } from "@/lib/unravel/poll";
import { store } from "@/lib/unravel/store";

const items = [
  { id: "q1", correct: "true" as const },
  { id: "q2", correct: "false" as const },
  { id: "q3", correct: "false" as const },
];

describe("poll scoring", () => {
  it("counts only correct answers", () => {
    expect(scoreOf(items, { q1: "true", q2: "true", q3: "false" })).toBe(2);
  });
  it("never counts don't know or blanks as correct", () => {
    expect(scoreOf(items, { q1: "dk" })).toBe(0);
  });
});

/** The poll is the lesson's only evidence, so a row must survive the wifi dropping at the moment it is sent. */
describe("sending a poll row", () => {
  const row: StartPoll = { kind: "start", at: "2026-12-09T09:00:00.000Z", anonId: "test-device", classCode: "T", year: "Year 12", answers: {}, conf: { c1: 3 }, score: 0 };
  const endpoint = data.config["pollEndpoint"];
  afterEach(() => {
    vi.unstubAllGlobals();
    store.del("pollQueue");
    data.config["pollEndpoint"] = endpoint ?? "";
  });

  it("keeps the row when the network fails, then sends the same row once it works", async () => {
    data.config["pollEndpoint"] = "https://collector.invalid/exec";
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", fetchMock);
    sendPoll(row);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(store.get<StartPoll[]>("pollQueue")).toEqual([row]);

    fetchMock.mockResolvedValue({ type: "opaque" });
    await flushPolls();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body)).toEqual(row);
    expect(store.get("pollQueue")).toBeNull();

    await flushPolls();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sends nothing when no collection address is set", () => {
    data.config["pollEndpoint"] = "";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    sendPoll(row);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.get("pollQueue")).toBeNull();
  });
});
