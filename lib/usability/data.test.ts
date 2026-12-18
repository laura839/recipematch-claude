import { describe, expect, it } from "vitest";
import { parseSubmission, safeEqual, toCsv } from "./data";
import { OPEN_QUESTIONS, answerKeys, taskOrderFor, tasksInOrder } from "./questions";

describe("task order", () => {
  it("starts T02, T04 and T06 with RecipeMatch and T03, T05 with web search", () => {
    expect(taskOrderFor("T02")).toBe("recipematch-first");
    expect(taskOrderFor("T04")).toBe("recipematch-first");
    expect(taskOrderFor("T06")).toBe("recipematch-first");
    expect(taskOrderFor("T03")).toBe("web-first");
    expect(taskOrderFor("T05")).toBe("web-first");
    expect(tasksInOrder("web-first")).toEqual(["web", "rm"]);
    expect(tasksInOrder("recipematch-first")).toEqual(["rm", "web"]);
  });

  it("has the eight open questions of the research plan", () => {
    expect(OPEN_QUESTIONS).toHaveLength(8);
  });
});

describe("parseSubmission", () => {
  const base = { id: "0b4f6a1e-1111-4222-8333-944455556666", participantCode: "T03", completed: false };

  it("rejects unknown participants, bad ids and missing answers", () => {
    expect(parseSubmission({ ...base, participantCode: "T01", answers: {} })).toBeNull();
    expect(parseSubmission({ ...base, participantCode: "Mari", answers: {} })).toBeNull();
    expect(parseSubmission({ ...base, id: "x", answers: {} })).toBeNull();
    expect(parseSubmission({ ...base })).toBeNull();
    expect(parseSubmission(null)).toBeNull();
  });

  it("derives the task order on the server, ignoring what the client sends", () => {
    const parsed = parseSubmission({ ...base, taskOrder: "recipematch-first", answers: {} });
    expect(parsed?.taskOrder).toBe("web-first");
  });

  it("keeps valid answers and drops unknown or invalid ones", () => {
    const parsed = parseSubmission({
      ...base,
      completed: true,
      answers: {
        consent: "jah",
        bg_cooking: "iga päev",
        bg_search: "kogu aeg",
        bg_uses_existing: 4,
        rm_ease: 9,
        rm_comfort: 2,
        rm_duration_s: 95,
        web_duration_s: -3,
        rm_started_at: "2026-12-18T10:00:00.000Z",
        web_started_at: "eile",
        open_1: "  Selge ja lihtne  ",
        email: "kedagi@example.com",
      },
    });
    expect(parsed?.completed).toBe(true);
    expect(parsed?.answers).toEqual({
      consent: "jah",
      bg_cooking: "iga päev",
      bg_uses_existing: 4,
      rm_comfort: 2,
      rm_duration_s: 95,
      rm_started_at: "2026-12-18T10:00:00.000Z",
      open_1: "Selge ja lihtne",
    });
  });

  it("caps very long texts", () => {
    const parsed = parseSubmission({ ...base, answers: { open_2: "a".repeat(10_000) } });
    expect(String(parsed?.answers.open_2)).toHaveLength(4000);
  });
});

describe("toCsv", () => {
  const row = {
    id: "abc12345",
    participantCode: "T02",
    taskOrder: "recipematch-first",
    completed: true,
    answers: { rm_duration_s: 120, open_1: 'Hea, aga "pasta" puudus,\nja juust ka', open_2: "=HYPERLINK(1)" },
    createdAt: new Date("2026-12-18T10:00:00Z"),
    updatedAt: new Date("2026-12-18T10:20:00Z"),
  };

  it("writes a header with every answer column and a BOM", () => {
    const csv = toCsv([]);
    expect(csv.startsWith("﻿")).toBe(true);
    const header = csv.slice(1).split("\r\n")[0].split(",");
    expect(header.slice(0, 2)).toEqual(["participant_code", "task_order"]);
    expect(header).toEqual(expect.arrayContaining(answerKeys()));
  });

  it("quotes commas, quotes and newlines and neutralises formulas", () => {
    const csv = toCsv([row]);
    expect(csv).toContain('"Hea, aga ""pasta"" puudus,\nja juust ka"');
    expect(csv).toContain("'=HYPERLINK(1)");
    expect(csv).toContain("T02,recipematch-first,jah,2026-12-18T10:00:00.000Z");
  });
});

describe("safeEqual", () => {
  it("compares strings", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
