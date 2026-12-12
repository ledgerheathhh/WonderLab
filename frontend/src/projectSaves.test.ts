import { expect, it, vi, afterEach } from "vitest";
import { ref } from "vue";
import { compoundExample } from "./compound";
import { projectSaves } from "./projectSaves";
import type { Project } from "./types";

function setup() {
  const project = compoundExample("zh");
  project.version = 2;
  const projects = ref([structuredClone(project)]);
  const active = ref(project);
  const storage = projectSaves(projects, active);
  return { projects, active, storage };
}
afterEach(() => vi.unstubAllGlobals());
it("serializes rapid edits with the server version of the previous acknowledgement", async () => {
  const { projects, active, storage } = setup();
  const requests: Project[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url, init) => {
      const p: Project = JSON.parse(init.body);
      requests.push(p);
      return Response.json({ ...p, version: p.version! + 1 });
    }),
  );
  storage.save(active.value);
  active.value.progress.answers.teach = "revision";
  storage.save(active.value);
  await storage.flush();
  expect(requests.map((p) => p.version)).toEqual([2, 3]);
  expect(requests[0].progress.answers.teach).toBeUndefined();
  expect(projects.value[0].progress.answers.teach).toBe("revision");
  expect(active.value.version).toBe(4);
});
it("keeps the draft on failure, retries, and never overwrites a stale version", async () => {
  const { projects, active, storage } = setup();
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce(Response.json({ ...active.value, version: 3 }))
    .mockResolvedValueOnce(
      Response.json({ detail: "changed" }, { status: 409 }),
    );
  vi.stubGlobal("fetch", fetch);
  active.value.progress.answers.teach = "mine";
  expect(await storage.save(active.value)).toBe(false);
  expect(projects.value[0].progress.answers.teach).toBe("mine");
  expect(await storage.save(projects.value[0])).toBe(true);
  expect(active.value.version).toBe(3);
  storage.save(active.value);
  storage.save(active.value);
  await storage.flush();
  expect(storage.state.get(active.value.id)).toBe("conflict");
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("keeps edits in the local copy while a conflicting project stays blocked", async () => {
  const { projects, active, storage } = setup();
  const send = vi
    .fn()
    .mockResolvedValue(Response.json({ detail: "changed" }, { status: 409 }));
  vi.stubGlobal("fetch", send);
  await storage.save(active.value);
  active.value.progress.answers.teach = "late edit";
  expect(await storage.save(active.value)).toBe(false);
  expect(projects.value[0].progress.answers.teach).toBe("late edit");
  expect(send).toHaveBeenCalledTimes(1);
});
