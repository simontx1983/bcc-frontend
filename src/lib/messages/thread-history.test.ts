/**
 * Joining the pages of a conversation. The fake server pages the way the
 * real one does: by offset, counted from the newest message.
 */

import { describe, expect, it } from "vitest";

import type { MessageItem } from "@/lib/api/types";
import {
  earlierWindow,
  foldEarlier,
  foldLatest,
  readEarlier,
  THREAD_PAGE_SIZE,
  type ThreadHistory,
} from "@/lib/messages/thread-history";

const msg = (id: number) => ({ id }) as MessageItem;
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

function server(count: number) {
  let ids = range(1, count);
  let requests = 0;
  return {
    get ids() {
      return ids;
    },
    get requests() {
      return requests;
    },
    arrive: (n: number) => {
      const newest = Math.max(0, ...ids);
      ids = [...ids, ...range(newest + 1, newest + n)];
    },
    remove: (gone: number[]) => {
      ids = ids.filter((id) => !gone.includes(id));
    },
    read: ({ page, perPage }: { page: number; perPage: number }) => {
      requests += 1;
      const end = ids.length - (page - 1) * perPage;
      const start = Math.max(0, end - perPage);
      return {
        items: end > 0 ? ids.slice(start, end).map(msg) : [],
        pagination: { page, per_page: perPage, total: null, has_more: start > 0 },
      };
    },
  };
}

type Server = ReturnType<typeof server>;
const newest = (s: Server) => s.read({ page: 1, perPage: THREAD_PAGE_SIZE });
const idsIn = (h: ThreadHistory) => h.items.map((m) => m.id);

async function loadEarlier(s: Server, h: ThreadHistory): Promise<ThreadHistory> {
  const page = await readEarlier(h, (window) => Promise.resolve(s.read(window)));
  const joined = foldEarlier(h, page);
  if (joined === null) throw new Error("not joined");
  return joined;
}

async function loadAll(s: Server, h: ThreadHistory): Promise<ThreadHistory> {
  let all = h;
  for (let i = 0; all.hasEarlier && i < 50; i++) all = await loadEarlier(s, all);
  return all;
}

describe("reading back to the first message", () => {
  it.each([1, 29, 30, 31, 58, 59, 60, 61, 95, 100, 317])(
    "%i messages: every one once, in order",
    async (count) => {
      const s = server(count);
      const all = await loadAll(s, foldLatest(null, newest(s)));
      expect(idsIn(all)).toEqual(range(1, count));
      expect(all.hasEarlier).toBe(false);
      // About one request per page: the overlap costs next to nothing.
      expect(s.requests).toBeLessThanOrEqual(Math.ceil(count / THREAD_PAGE_SIZE) + 1);
    },
  );

  it("never asks for more than the server's 100 per page, and always overlaps", () => {
    for (let count = 1; count <= 2000; count++) {
      const { page, perPage } = earlierWindow(count);
      expect(page).toBeGreaterThanOrEqual(2);
      expect(perPage).toBeGreaterThanOrEqual(1);
      expect(perPage).toBeLessThanOrEqual(100);
      expect((page - 1) * perPage).toBeLessThan(Math.max(2, count));
      expect(page * perPage).toBeGreaterThanOrEqual(count);
    }
  });
});

describe("the conversation changes between two reads", () => {
  it("messages that arrive don't repeat or skip any", async () => {
    const s = server(95);
    let h = foldLatest(null, newest(s));
    s.arrive(7);
    h = await loadEarlier(s, h);
    h = foldLatest(h, newest(s));
    expect(idsIn(await loadAll(s, h))).toEqual(range(1, 102));
  });

  it("more than a page arrived: starts again from the newest, without a hole", async () => {
    const s = server(95);
    const h = await loadEarlier(s, foldLatest(null, newest(s)));
    s.arrive(45);
    const again = foldLatest(h, newest(s));
    expect(idsIn(again)).toEqual(range(111, 140));
    expect(again.hasEarlier).toBe(true);
    expect(idsIn(await loadAll(s, again))).toEqual(range(1, 140));
  });

  it("messages removed from the loaded part don't make it skip older ones", async () => {
    const s = server(95);
    const h = foldLatest(null, newest(s));
    s.remove(range(66, 90));
    const all = await loadAll(s, h);
    expect(idsIn(all).filter((id) => id < 66)).toEqual(range(1, 65));
  });

  it("a removed message leaves the newest part with the next refresh", () => {
    const s = server(95);
    const h = foldLatest(null, newest(s));
    s.remove([80]);
    expect(idsIn(foldLatest(h, newest(s)))).not.toContain(80);
  });

  it("a page that doesn't reach the loaded messages is not joined on", () => {
    const h: ThreadHistory = { items: range(50, 60).map(msg), hasEarlier: true };
    const page = { items: range(10, 20).map(msg), pagination: { page: 3, per_page: 11, total: null, has_more: true } };
    expect(foldEarlier(h, page)).toBeNull();
  });

  it("in any order of arriving, removing, refreshing and loading, nothing is missing or double", async () => {
    let seed = 7;
    const random = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % n;
    };
    for (let run = 0; run < 300; run++) {
      const s = server(40 + random(200));
      let h = foldLatest(null, newest(s));
      for (let step = 0; step < 8; step++) {
        const what = random(4);
        if (what === 0) s.arrive(1 + random(50));
        else if (what === 1) s.remove([s.ids[random(s.ids.length)] ?? 0]);
        else if (what === 2) h = foldLatest(h, newest(s));
        else if (h.hasEarlier && h.items.some((m) => newest(s).items.some((n) => n.id === m.id))) {
          h = await loadEarlier(s, h);
        }
        const loaded = idsIn(h);
        expect(new Set(loaded).size).toBe(loaded.length);
        const first = loaded[0] ?? 0;
        const last = loaded[loaded.length - 1] ?? 0;
        // Every message the server still has between the ends is there.
        const between = s.ids.filter((id) => id >= first && id <= last);
        expect(between.filter((id) => !loaded.includes(id))).toEqual([]);
      }
    }
  });
});
