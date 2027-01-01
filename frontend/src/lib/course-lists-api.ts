import {
  ApiError,
  authenticatedFetch,
  parseErrorMessage,
} from "@/lib/api";

const ENDPOINT = "/api/v1/subscriptions/course-lists/";

export interface CourseListItem {
  id: string;
  title: string;
}

export interface CourseList {
  id: string;
  name: string;
  description: string;
  course_count: number;
  created_at: string;
  courses: CourseListItem[];
}

// Get all personal course lists
export async function fetchCourseLists(): Promise<CourseList[]> {
  const response = await authenticatedFetch(ENDPOINT);

  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Unable to load course lists.")
    );
  }

  const data = await response.json();

  return data.lists ?? [];
}

// Create a new list
export async function createCourseList(
  name: string,
  description = ""
): Promise<CourseList> {
  const response = await authenticatedFetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description }),
  });

  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Unable to create list.")
    );
  }

  return response.json();
}

// Update list name or description
export async function updateCourseList(
  listId: string,
  name: string,
  description: string
): Promise<CourseList> {
  const response = await authenticatedFetch(`${ENDPOINT}${listId}/`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description }),
  });

  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Unable to update list.")
    );
  }

  return response.json();
}

// Delete a personal list
export async function deleteCourseList(
  listId: string
): Promise<void> {
  const response = await authenticatedFetch(`${ENDPOINT}${listId}/`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Unable to delete list.")
    );
  }
}

// Add an accessible course to a list
export async function addCourseToList(
  listId: string,
  courseId: string
): Promise<void> {
  const response = await authenticatedFetch(
    `${ENDPOINT}${listId}/courses/`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ course_id: courseId }),
    }
  );

  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Unable to add course.")
    );
  }
}

// Remove a course from a list
export async function removeCourseFromList(
  listId: string,
  courseId: string
): Promise<void> {
  const response = await authenticatedFetch(
    `${ENDPOINT}${listId}/courses/${courseId}/`,
    { method: "DELETE" }
  );

  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Unable to remove course.")
    );
  }
}