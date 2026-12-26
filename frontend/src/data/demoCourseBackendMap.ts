
/**
 * Maps existing demo course IDs to their real Django database UUIDs.
 * Keep demo IDs unchanged because learner demo data references them.
 */
export const DEMO_COURSE_BACKEND_IDS: Record<string, string> = {
  "demo-crs-python-masterclass":
    "1b26057a-fc31-4464-85ce-2e4f4f14795a",

  "demo-crs-fastapi-python":
    "d8f6a1d5-4a6d-401c-9007-4e2a50868bea",

  "demo-crs-fullstack-django-react":
    "d83ba67a-6e83-4a7d-b29b-6159f3531570",

  "demo-crs-fullstack-microservices":
    "20c87779-c293-488e-a9c3-ea8c107a7f29",

  "demo-crs-java-spring":
    "eeabccc9-8c26-434e-9194-f2d523e043e3",

  "demo-crs-react-architecture":
    "fc1e841a-629c-40a1-858c-6b4f578a9626",

  "demo-crs-data-science-analytics":
    "77b86208-a187-47d6-8a4d-1112d30b4cd8",

  "demo-crs-ai-llm-systems":
    "4cfdd14f-0d71-488a-b7bb-178f428d44d7",

  "demo-crs-ml-production":
    "eb920e6c-e3db-46e5-917f-4df6ed3643b0",

  "demo-crs-ml-foundations":
    "adf2a58d-db83-4cad-b169-bcc627aa0fb1",

  "demo-crs-cloud-foundations":
    "cf12b9a7-b042-4304-a72c-0d670f7e3774",

  "demo-crs-aws-architect":
    "8f30760c-8ab1-4c5e-a3be-54cbcff55bcc",

  "demo-crs-devops-cicd":
    "d8d5f801-1fe1-4f6c-999b-4cedf01a3af1",

  "demo-crs-cybersecurity-appsec":
    "e71a6feb-9bd0-42f2-8ad4-90d4ea8bf163",

  "demo-crs-uiux-systems":
    "4cd763f2-d917-4599-b9c1-029ee475cfc2",

  "demo-crs-cloud-zero-trust":
    "ebe90393-78d4-4f11-862c-95147758ef6f",


    // Sample catalogue courses
  "sample-crs-python-fullstack":
    "a1e67f86-af2d-4608-b38a-29219d28b8be",

  "sample-crs-java":
    "7b8ec8d7-1be3-49ed-919f-bfe32308d52f",

  "sample-crs-react":
    "9047a55f-bcb2-4c45-8b30-4d21bff4f20c",

  "sample-crs-django":
    "b2dc160a-d864-49af-8169-ba37ec36a092",
  "sample-crs-aws": "8f30760c-8ab1-4c5e-a3be-54cbcff55bcc",
  "sample-crs-devops": "d8d5f801-1fe1-4f6c-999b-4cedf01a3af1",
};

const PREFERRED_DEMO_COURSE_IDS: Record<string, string> = {
  "8f30760c-8ab1-4c5e-a3be-54cbcff55bcc": "demo-crs-aws-architect",
  "d8d5f801-1fe1-4f6c-999b-4cedf01a3af1": "demo-crs-devops-cicd",
};

export function getBackendCourseId(demoCourseId: string): string | null {
  return DEMO_COURSE_BACKEND_IDS[demoCourseId] ?? null;
}

export function getDemoCourseId(backendCourseId: string): string | null {
  const preferredId = PREFERRED_DEMO_COURSE_IDS[backendCourseId];

  if (preferredId) {
    return preferredId;
  }

  return (
    Object.entries(DEMO_COURSE_BACKEND_IDS).find(
      ([, backendId]) => backendId === backendCourseId
    )?.[0] ?? null
  );
}


