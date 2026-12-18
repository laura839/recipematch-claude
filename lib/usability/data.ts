import {
  allQuestions,
  answerKeys,
  isParticipantCode,
  taskOrderFor,
  type ParticipantCode,
  type TaskOrder,
} from "./questions";

/** Pure helpers for validating and exporting usability test answers (no I/O). */

export type Answers = Record<string, string | number>;

export type SubmittedResponse = {
  id: string;
  participantCode: ParticipantCode;
  taskOrder: TaskOrder;
  completed: boolean;
  answers: Answers;
};

const MAX_TEXT = 4000;
const ID_PATTERN = /^[a-zA-Z0-9-]{8,64}$/;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

/**
 * Validates a submitted body. Unknown keys are dropped, texts are trimmed and capped,
 * choices and scales must be one of the allowed values. Returns null if the body is unusable.
 */
export function parseSubmission(body: unknown): SubmittedResponse | null {
  if (!body || typeof body !== "object") return null;
  const { id, participantCode, completed, answers } = body as Record<string, unknown>;
  if (typeof id !== "string" || !ID_PATTERN.test(id)) return null;
  if (!isParticipantCode(participantCode)) return null;
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) return null;

  const questions = new Map(allQuestions().map((q) => [q.id, q]));
  const raw = answers as Record<string, unknown>;
  const clean: Answers = {};

  for (const key of answerKeys()) {
    const value = raw[key];
    if (value === undefined || value === null || value === "") continue;
    const question = questions.get(key);

    if (key === "consent") {
      if (value === "jah") clean[key] = "jah";
    } else if (key.endsWith("duration_s")) {
      if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 86_400) clean[key] = value;
    } else if (key.endsWith("_at")) {
      if (typeof value === "string" && ISO_PATTERN.test(value)) clean[key] = value;
    } else if (question?.kind === "scale") {
      if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5) clean[key] = value;
    } else if (question?.kind === "choice") {
      if (typeof value === "string" && question.options.some((o) => o.value === value)) clean[key] = value;
    } else if (question?.kind === "text") {
      if (typeof value === "string" && value.trim()) clean[key] = value.trim().slice(0, MAX_TEXT);
    }
  }

  return {
    id,
    participantCode,
    taskOrder: taskOrderFor(participantCode),
    completed: completed === true,
    answers: clean,
  };
}

export type StoredResponse = {
  id: string;
  participantCode: string;
  taskOrder: string;
  completed: boolean;
  answers: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export const CSV_META_COLUMNS = ["participant_code", "task_order", "completed", "created_at", "updated_at", "session_id"];

function csvCell(value: unknown): string {
  if (value === undefined || value === null) return "";
  const text = String(value);
  // Neutralise spreadsheet formulas (CSV injection) and quote when needed.
  const safe = /^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Builds a UTF-8 CSV (with BOM, so Excel shows õ, ä, ö, ü correctly), one row per session. */
export function toCsv(rows: StoredResponse[]): string {
  const keys = answerKeys();
  const lines = [[...CSV_META_COLUMNS, ...keys].map(csvCell).join(",")];
  for (const row of rows) {
    const answers = (row.answers && typeof row.answers === "object" ? row.answers : {}) as Record<string, unknown>;
    lines.push(
      [
        row.participantCode,
        row.taskOrder,
        row.completed ? "jah" : "ei",
        row.createdAt.toISOString(),
        row.updatedAt.toISOString(),
        row.id,
        ...keys.map((k) => answers[k]),
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return "﻿" + lines.join("\r\n") + "\r\n";
}

/** Constant-time string comparison for the export key. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
