// Tests for the site choice of a second and a third landmark tower in a city: a block with a
// built tower is never offered and never built on. Defect of 2026-11-11: three requests in a row
// got the same block ("Downtown, on the avenue", block 2,2), so three towers stood in one another.
// The city is a real 5 x 5 plan from the city generator.
// Run: cd apps/editor && bun test tests/tower-free-site.test.ts
import { describe, expect, test } from "bun:test";
import { architectureGenerator } from "../src/lib/copilot/director/generators/architecture";
import { cityGenerator } from "../src/lib/copilot/director/generators/city";
import { readSites, rectsOverlap, siteMetadata } from "../src/lib/copilot/director/site";
import { buildingRects, cityPlaces } from "../src/lib/generators/architecture/siting";
import type { Brief, BuiltSite, ChoiceQuestion, CitySiteFacts, DirectorContext, SiteRecord, SiteRect } from "../src/lib/copilot/director/types";

// ── Fixtures ──────────────────────────────────────────────────

type Node = { id: string; name: string; parentId?: string; kind?: string; transform?: unknown; metadata?: Record<string, unknown> };
type Block = CitySiteFacts["blocks"][number];

function mockEditor() {
  const nodes = new Map<string, Node>();
  const scene = { nodes, addNode: (n: Node) => nodes.set(n.id, n), removeNode: (id: string) => nodes.delete(id), getNode: (id: string) => nodes.get(id) };
  const editor = { scene, execute: (cmd: { execute: (s: typeof scene) => void }) => cmd.execute(scene) };
  return editor;
}
type Editor = ReturnType<typeof mockEditor>;

const PROMPT = "build a tall landmark skyscraper tower in the downtown";
const brief = (understanding = "A tall landmark skyscraper tower in the downtown."): Brief => ({ mode: "build", understanding, style: { era: "modern city" }, tasks: [] });

function ctxOf(editor: Editor, opts: { anchor?: { x: number; z: number }; replace?: BuiltSite; ask?: string[] } = {}): DirectorContext {
  return {
    editor: editor as never,
    prompt: PROMPT,
    brief: brief(),
    anchor: opts.anchor ?? { x: 0, z: 0 },
    sites: readSites(editor as never),
    ...(opts.replace ? { replace: opts.replace } : {}),
    ...(opts.ask ? { ask: opts.ask } : {}),
    step: () => {},
    pause: async () => {},
    callModel: async () => ({ text: "" })
  };
}

/** A scene with one real city of the city generator at 0,0 (5 x 5 blocks by default). */
async function cityScene(size = "metropolis") {
  const editor = mockEditor();
  const cityBrief: Brief = { mode: "build", understanding: "A city", tasks: [{ generator: "city", title: "City", params: {} }] };
  const v = cityGenerator.validate({ size, kit: "commercial", streetTrees: "none", seed: 3 }, cityBrief) as Record<string, unknown>;
  await cityGenerator.run(v, {}, { ...ctxOf(editor), brief: cityBrief, prompt: "create a city" });
  const site = readSites(editor as never).find((s) => s.facts.city);
  if (!site?.facts.city) throw new Error("no city site");
  return { editor, city: site.facts.city, cityId: site.id };
}

const gen = architectureGenerator;
const validate = (params: Record<string, unknown>) => gen.validate(params, brief()) as Record<string, unknown>;
const siteQuestion = (qs: ChoiceQuestion[]) => qs.find((q) => q.id === "site");
const towersOf = (editor: Editor) => readSites(editor as never).filter((s) => s.generator === "architecture");
const idOf = (b: Block) => `block:${b.i},${b.j}`;
const lots = (city: CitySiteFacts) => city.blocks.filter((b) => b.kind === "lot" && !/park/i.test(b.zone));
const blockById = (city: CitySiteFacts, id: string) => city.blocks.find((b) => idOf(b) === id);

function siteOf(editor: Editor, folderId: string): BuiltSite {
  const s = readSites(editor as never).find((x) => x.id === folderId);
  if (!s) throw new Error("no site record");
  return s;
}

function inside(inner: SiteRect, outer: SiteRect) {
  return inner.x0 >= outer.x0 - 1e-6 && inner.x1 <= outer.x1 + 1e-6 && inner.z0 >= outer.z0 - 1e-6 && inner.z1 <= outer.z1 + 1e-6;
}

function expectNoOverlap(sites: BuiltSite[]) {
  for (let a = 0; a < sites.length; a++)
    for (let b = a + 1; b < sites.length; b++) expect(rectsOverlap(sites[a].facts.rect, sites[b].facts.rect), `${sites[a].title} and ${sites[b].title}`).toBe(false);
}

/** A tower site record on a block (no geometry): the ground it holds is 10 x 10 m at the block center. */
function addTowerRecord(editor: Editor, block: Block, title = `Tower on ${block.i},${block.j}`): BuiltSite {
  const x = (block.rect.x0 + block.rect.x1) / 2;
  const z = (block.rect.z0 + block.rect.z1) / 2;
  const record: SiteRecord = {
    v: 1,
    generator: "architecture",
    title,
    params: { style: "modern-tower", at: { x, z }, site: idOf(block) },
    facts: { center: { x, z }, rect: { x0: x - 5, z0: z - 5, x1: x + 5, z1: z + 5 }, height: 60, summary: "glass tower", building: { style: "modern-tower glass", height: 60, footprint: 10 } }
  };
  const id = `record:${block.i},${block.j}:${editor.scene.nodes.size}`;
  editor.scene.nodes.set(id, { id, name: title, kind: "group", metadata: siteMetadata(record) });
  return siteOf(editor, id);
}

// ── The defect: three requests in a row ───────────────────────

describe("a second and a third tower in the downtown", () => {
  test("the suggested choice is a new block each time; the three towers do not overlap", async () => {
    const { editor, city } = await cityScene();
    expect(city.blocks.length).toBe(25);
    const offered: string[] = [];
    const built: BuiltSite[] = [];
    for (let k = 0; k < 3; k++) {
      const ctx = ctxOf(editor);
      // The director sends site "downtown". It is not a block id, so the question is asked.
      const v = validate({ style: "modern-tower", site: "downtown" });
      const q = siteQuestion(gen.choices!(v, ctx))!;
      expect(q.title).toBe("Where should it stand?");
      const first = q.options[0];
      expect(q.suggested).toBe(first.id);
      expect(first.label).toBe("Downtown, on the avenue");
      // The hint names the block of the option.
      const block = blockById(city, first.id)!;
      expect(first.hint!.startsWith(`block ${block.i},${block.j}`), first.hint).toBe(true);
      expect(block.zone).toBe("downtown");
      // No option is a block that has a tower.
      const held = towersOf(editor).map((s) => `block:${s.facts.building!.block!.join(",")}`);
      for (const o of q.options) expect(held).not.toContain(o.id);
      offered.push(first.id);
      const res = await gen.run(v, { site: { optionIds: [q.suggested] } }, ctx);
      const site = siteOf(editor, res.nodeIds[0]);
      expect(site.params.site).toBe(first.id);
      expect(inside(site.facts.rect, block.rect)).toBe(true);
      expect(res.summary).not.toMatch(/already has/);
      built.push(site);
    }
    console.info(`[tower sites] suggested: ${offered.join(" | ")}; centers: ${built.map((s) => `${s.facts.center.x},${s.facts.center.z}`).join(" | ")}`);
    expect(new Set(offered).size).toBe(3);
    expect(new Set(built.map((s) => s.facts.building!.block!.join(","))).size).toBe(3);
    expectNoOverlap(built);
    expect(towersOf(editor).length).toBe(3);
  });

  test("with no question (no answer): three runs take three blocks", async () => {
    const { editor, city } = await cityScene();
    for (let k = 0; k < 3; k++) await gen.run(validate({ style: "modern-tower" }), {}, ctxOf(editor));
    const towers = towersOf(editor);
    expect(towers.length).toBe(3);
    expect(new Set(towers.map((s) => String(s.params.site))).size).toBe(3);
    for (const s of towers) expect(blockById(city, String(s.params.site))?.zone).toBe("downtown");
    expectNoOverlap(towers);
  });

  test("a site param or an answer that names a block with a tower: the nearest free block", async () => {
    const { editor, city } = await cityScene();
    const first = await gen.run(validate({ style: "modern-tower" }), {}, ctxOf(editor));
    const one = siteOf(editor, first.nodeIds[0]);
    const heldId = String(one.params.site);
    // The director names the block of tower 1 (it reads "on block i,j" in the [Built] line).
    const second = await gen.run(validate({ style: "modern-tower", site: heldId }), {}, ctxOf(editor));
    const two = siteOf(editor, second.nodeIds[0]);
    expect(two.params.site).not.toBe(heldId);
    expect(String(two.params.site)).toMatch(/^block:/);
    expect(second.summary).toContain(`the block that was asked for already has ${one.title}, so it stands on the nearest free block`);
    // An old answer of the popup (the block is taken now).
    const third = await gen.run(validate({ style: "modern-tower" }), { site: { optionIds: [heldId] } }, ctxOf(editor));
    const three = siteOf(editor, third.nodeIds[0]);
    expect(new Set([heldId, two.params.site, three.params.site]).size).toBe(3);
    for (const s of [two, three]) expect(inside(s.facts.rect, blockById(city, String(s.params.site))!.rect)).toBe(true);
    expectNoOverlap([one, two, three]);
  });

  test("a point from the params that is inside a built tower: the new tower stands beside it", async () => {
    const { editor } = await cityScene();
    const first = await gen.run(validate({ style: "modern-tower" }), {}, ctxOf(editor));
    const one = siteOf(editor, first.nodeIds[0]);
    const second = await gen.run(validate({ style: "modern-tower", at: { ...one.facts.center } }), {}, ctxOf(editor));
    const two = siteOf(editor, second.nodeIds[0]);
    expectNoOverlap([one, two]);
    expect(second.summary).toContain(`it stands beside ${one.title}, not on top of it`);
  });
});

// ── The options when blocks fill up ───────────────────────────

describe("site options skip the blocks that have a building", () => {
  test("downtown first, then commercial; no central option when each core block has a building", async () => {
    const { editor, city } = await cityScene();
    const core = lots(city).filter((b) => /downtown|commercial/.test(b.zone));
    const downtown = core.filter((b) => b.zone === "downtown");
    expect(downtown.length).toBeGreaterThanOrEqual(3);
    const v = validate({ style: "modern-tower" });

    for (const b of downtown) addTowerRecord(editor, b);
    let q = siteQuestion(gen.choices!(v, ctxOf(editor)))!;
    // No downtown block is free: the label does not say "Downtown", and the hint names the block.
    expect(q.options[0].label).toMatch(/^Commercial, /);
    expect(blockById(city, q.options[0].id)!.zone).toBe("commercial");
    expect(q.options[0].hint).toContain(`block ${q.options[0].id.slice(6)}`);

    for (const b of core) if (b.zone !== "downtown") addTowerRecord(editor, b);
    q = siteQuestion(gen.choices!(v, ctxOf(editor)))!;
    const taken = new Set(core.map(idOf));
    expect(q.options.map((o) => o.label)).toEqual([expect.stringMatching(/corner, at the edge$/), "Beside the city"]);
    for (const o of q.options) expect(taken.has(o.id)).toBe(false);
    // The default (no answer) is the first option, a free block.
    const res = await gen.run(v, {}, ctxOf(editor));
    const site = siteOf(editor, res.nodeIds[0]);
    expect(site.params.site).toBe(q.options[0].id);
    expectNoOverlap(towersOf(editor));
  });

  test("each lot has a building: no site question, the tower stands beside the city", async () => {
    const { editor, city } = await cityScene("town");
    for (const b of lots(city)) addTowerRecord(editor, b);
    const v = validate({ style: "modern-tower" });
    expect(siteQuestion(gen.choices!(v, ctxOf(editor)))).toBeUndefined();
    // An answer that names a block finds no free block.
    const res = await gen.run(v, { site: { optionIds: [idOf(lots(city)[0])] } }, ctxOf(editor));
    const site = siteOf(editor, res.nodeIds[0]);
    expect(site.params.site).toBe("beside");
    expect(res.summary).toMatch(/already has .+, so it stands beside the city/);
    expect(rectsOverlap(site.facts.rect, city.groundRect)).toBe(false);
    // A second tower beside the city does not stand in the first.
    const again = await gen.run(v, {}, ctxOf(editor));
    expectNoOverlap([site, siteOf(editor, again.nodeIds[0])]);
  });

  test("cityPlaces: a taken rectangle moves the central and the corner option", async () => {
    const { city } = await cityScene();
    const ext = (f: number) => ({ hx: f / 2, back: f / 2, front: f / 2 });
    const free = cityPlaces(city, ext, 10, { x: 0, z: 0 });
    expect(free.map((p) => p.id)).toEqual([free[0].id, free[1].id, "beside"]);
    const taken = [free[0].block!.rect, free[1].block!.rect];
    const next = cityPlaces(city, ext, 10, { x: 0, z: 0 }, taken);
    expect(next.length).toBe(3);
    for (const p of next) expect([free[0].id, free[1].id]).not.toContain(p.id);
    // Only the records of the architecture generator hold ground.
    const river = { id: "r", v: 1, generator: "river", title: "River", params: {}, facts: { center: { x: 0, z: 0 }, rect: city.groundRect, summary: "river" } } as BuiltSite;
    expect(buildingRects([river])).toEqual([]);
  });
});

// ── Replace ───────────────────────────────────────────────────

describe("a replace keeps its place", () => {
  test("a taller tower stays on its block, also when another tower stands on that block", async () => {
    const { editor, city } = await cityScene();
    const first = await gen.run(validate({ style: "modern-tower" }), {}, ctxOf(editor));
    const old = siteOf(editor, first.nodeIds[0]);
    const block = blockById(city, String(old.params.site))!;
    // A scene that was saved with the defect: a second tower on the same block.
    addTowerRecord(editor, block, "Old twin");
    const v = validate({ ...old.params, height: 190 });
    const ctx = ctxOf(editor, { replace: old, anchor: old.facts.center });
    expect(gen.choices!(v, ctx)).toEqual([]);
    const res = await gen.run(v, {}, ctx);
    const now = siteOf(editor, res.nodeIds[0]);
    expect(now.params.at).toEqual(old.params.at);
    expect(now.params.site).toBe(old.params.site);
    expect(res.summary).toMatch(/same place/);
  });

  test("asking the site again offers the tower's own block, not the block of another tower", async () => {
    const { editor } = await cityScene();
    const a = siteOf(editor, (await gen.run(validate({ style: "modern-tower" }), {}, ctxOf(editor))).nodeIds[0]);
    const b = siteOf(editor, (await gen.run(validate({ style: "modern-tower" }), {}, ctxOf(editor))).nodeIds[0]);
    const { site: _site, at: _at, ...rest } = b.params;
    const q = siteQuestion(gen.choices!(validate(rest), ctxOf(editor, { replace: b, anchor: b.facts.center, ask: ["site"] })))!;
    const ids = q.options.map((o) => o.id);
    expect(ids).toContain(String(b.params.site));
    expect(ids).not.toContain(String(a.params.site));
  });
});
