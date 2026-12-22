import { useSyncExternalStore } from "react";

import {
  SAMPLE_ADMIN_CODING_EXERCISES,
  toLearnerCodingExercise,
} from "@/data/sampleData/codingExercises";
import type {
  AdminCodingExerciseRecord,
  AdminExercisePayload,
  AdminMappingPayload,
  AdminTestCasePayload,
  LearnerCodingExerciseRecord,
} from "@/lib/coding-exercises-api";

const STORAGE_KEY = "hrx_lms_coding_exercises_v1";

let cachedExercises: AdminCodingExerciseRecord[] | null = null;
const listeners = new Set<() => void>();

function loadExercises(): AdminCodingExerciseRecord[] {
  if (cachedExercises) {
    return cachedExercises;
  }
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AdminCodingExerciseRecord[];
        if (Array.isArray(parsed)) {
          cachedExercises = parsed;
          return cachedExercises;
        }
      }
    } catch {
      // Ignore malformed storage and fall back to seed data
    }
  }
  cachedExercises = structuredClone(SAMPLE_ADMIN_CODING_EXERCISES);
    const cloudExercise = cachedExercises.find(
    (ex) => ex.id === "7b431f0d-adce-484d-9a79-080457440d6a"
  );

  if (cloudExercise) {
    cloudExercise.course_mappings = [
      ...cloudExercise.course_mappings.filter(
        (mapping) => mapping.course_id !== "demo-crs-cloud-zero-trust"
      ),
      {
        id: "map-cloud-sum-1",
        exercise: cloudExercise.id,
        exercise_title: cloudExercise.title,
        exercise_language: cloudExercise.language,
        exercise_status: cloudExercise.status,
        course_id: "demo-crs-cloud-zero-trust",
        course_title: "Network Security and Administration",
        lesson_title: "Coding Exercise: Find the Sum of Two Numbers",
        order_index: 99,
        is_required: true,
        is_published: true,
      },
    ];
  }
  return cachedExercises;
}

function saveExercises(next: AdminCodingExerciseRecord[]): void {
  cachedExercises = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDemoCodingExercises(): AdminCodingExerciseRecord[] {
  return useSyncExternalStore(subscribe, loadExercises, loadExercises);
}

export function getDemoLearnerExercisesForCourse(
  courseId: string
): LearnerCodingExerciseRecord[] {
  const all = loadExercises();
  return all
    .map((ex) => toLearnerCodingExercise(ex, courseId))
    .filter((item): item is LearnerCodingExerciseRecord => item !== null)
    .sort((a, b) => a.order_index - b.order_index);
}

export function createDemoCodingExercise(
  payload: AdminExercisePayload
): AdminCodingExerciseRecord {
  const now = new Date().toISOString();
  const created: AdminCodingExerciseRecord = {
    id: `demo-ex-${Date.now()}`,
    title: payload.title,
    description: payload.description,
    instructions: payload.instructions,
    language: payload.language,
    starter_code: payload.starter_code,
    solution_code: payload.solution_code ?? "",
    difficulty: payload.difficulty,
    time_limit_seconds: payload.time_limit_seconds ?? 5,
    memory_limit_kb: payload.memory_limit_kb ?? 128000,
    max_score: payload.max_score ?? 100,
    status: payload.status,
    sample_test_count: 0,
    hidden_test_count: 0,
    test_cases: [],
    course_mappings: [],
    created_at: now,
    updated_at: now,
  };
  saveExercises([created, ...loadExercises()]);
  return created;
}

export function updateDemoCodingExercise(
  exerciseId: string,
  payload: Partial<AdminExercisePayload>
): void {
  const now = new Date().toISOString();
  const next = loadExercises().map((ex) =>
    ex.id === exerciseId ? { ...ex, ...payload, updated_at: now } : ex
  );
  saveExercises(next);
}

export function deleteDemoCodingExercise(exerciseId: string): void {
  saveExercises(loadExercises().filter((ex) => ex.id !== exerciseId));
}

export function addDemoExerciseTestCase(
  exerciseId: string,
  payload: AdminTestCasePayload
): void {
  const next = loadExercises().map((ex) => {
    if (ex.id !== exerciseId) return ex;
    const updatedTestCases = [
      ...ex.test_cases,
      {
        id: `demo-tc-${Date.now()}`,
        exercise: exerciseId,
        name: payload.name,
        stdin: payload.stdin,
        expected_output: payload.expected_output,
        is_hidden: payload.is_hidden,
        weight: payload.weight ?? 1,
        order_index: payload.order_index ?? ex.test_cases.length + 1,
      },
    ];
    return {
      ...ex,
      test_cases: updatedTestCases,
      sample_test_count: updatedTestCases.filter((t) => !t.is_hidden).length,
      hidden_test_count: updatedTestCases.filter((t) => t.is_hidden).length,
      updated_at: new Date().toISOString(),
    };
  });
  saveExercises(next);
}

export function deleteDemoExerciseTestCase(
  exerciseId: string,
  testCaseId: string
): void {
  const next = loadExercises().map((ex) => {
    if (ex.id !== exerciseId) return ex;
    const updatedTestCases = ex.test_cases.filter((t) => t.id !== testCaseId);
    return {
      ...ex,
      test_cases: updatedTestCases,
      sample_test_count: updatedTestCases.filter((t) => !t.is_hidden).length,
      hidden_test_count: updatedTestCases.filter((t) => t.is_hidden).length,
      updated_at: new Date().toISOString(),
    };
  });
  saveExercises(next);
}

export function addDemoCourseMapping(payload: AdminMappingPayload): void {
  const next = loadExercises().map((ex) => {
    if (ex.id !== payload.exercise) return ex;
    const filtered = ex.course_mappings.filter(
      (m) => m.course_id !== payload.course_id
    );
    return {
      ...ex,
      course_mappings: [
        ...filtered,
        {
          id: `demo-map-${Date.now()}`,
          exercise: ex.id,
          exercise_title: ex.title,
          exercise_language: ex.language,
          exercise_status: ex.status,
          course_id: payload.course_id,
          course_title: payload.course_title,
          lesson_title: payload.lesson_title || ex.title,
          order_index: payload.order_index,
          is_required: payload.is_required ?? true,
          is_published: payload.is_published,
        },
      ],
      updated_at: new Date().toISOString(),
    };
  });
  saveExercises(next);
}

export function deleteDemoCourseMapping(
  exerciseId: string,
  mappingId: string
): void {
  const next = loadExercises().map((ex) => {
    if (ex.id !== exerciseId) return ex;
    return {
      ...ex,
      course_mappings: ex.course_mappings.filter((m) => m.id !== mappingId),
      updated_at: new Date().toISOString(),
    };
  });
  saveExercises(next);
}
