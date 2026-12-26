import { useEffect, useState } from "react";
import { authenticatedFetch } from "@/lib/api";

export interface EmployeeAssignedCourse {
  assignment_id: string;
  id: string;
  course_id: string;
  title: string;
  category: string;
  level: string;
  instructor_name: string;
  thumbnail_url: string;
  duration_label: string;
  progress_pct: number;
  status: string;
  is_mandatory: boolean;
  mandatory: boolean;
  assigned_date: string;
  due_date: string | null;
}

export interface EmployeeLearningPathCourse {
  id: string;
  title: string;
  category: string;
  level: string;
  duration_label: string;
  progress_pct: number;
  status: string;
}

export interface EmployeeLearningPath {
  id: string;
  title: string;
  description: string;
  courses_count: number;
  progress_pct: number;
  courses: EmployeeLearningPathCourse[];
}

export interface EmployeeDashboardData {
  is_employee: boolean;
  organization?: {
    id: string;
    name: string;
    role: string;
  };
  summary?: {
    assigned_count: number;
    mandatory_count: number;
    mandatory_completed_count: number;
    overall_progress_pct: number;
    upcoming_deadlines_count: number;
    certificates_count: number;
  };
  assigned_courses: EmployeeAssignedCourse[];
  mandatory_training: EmployeeAssignedCourse[];
  learning_paths: EmployeeLearningPath[];
}

export function useEmployeeDashboard() {
  const [data, setData] = useState<EmployeeDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    authenticatedFetch("/api/v1/organizations/employee/dashboard/")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (active && payload?.is_employee) {
          setData(payload as EmployeeDashboardData);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return {
    data,
    isEmployee: Boolean(data?.is_employee),
    organization: data?.organization ?? null,
    summary: data?.summary ?? null,
    assignedCourses: data?.assigned_courses ?? [],
    mandatoryTraining: data?.mandatory_training ?? [],
    learningPaths: data?.learning_paths ?? [],
    loading,
  };
}
