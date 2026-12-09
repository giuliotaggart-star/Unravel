import { afterEach, describe, expect, it, vi } from "vitest";
import { store } from "@/lib/unravel/store";

/** Some locked-down browsers throw on any use of device storage. The lesson must still keep its place. */
describe("store when the browser refuses device storage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps values in memory, so a sent poll still shows as sent", () => {
    const refuse = () => {
      throw new DOMException("denied", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(refuse);

    expect(store.get("poll")).toBeNull();
    store.set("poll", { kind: "start", score: 3 });
    expect(store.get<{ score: number }>("poll")?.score).toBe(3);
    store.del("poll");
    expect(store.get("poll")).toBeNull();
  });

  it("uses device storage when it is allowed", () => {
    store.set("probe", 1);
    expect(localStorage.getItem("unravel.probe")).toBe("1");
    store.del("probe");
    expect(localStorage.getItem("unravel.probe")).toBeNull();
  });
});
