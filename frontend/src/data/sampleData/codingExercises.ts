import type {
  AdminCodingExerciseRecord,
  LearnerCodingExerciseRecord,
} from "@/lib/coding-exercises-api";

export const SAMPLE_ADMIN_CODING_EXERCISES: AdminCodingExerciseRecord[] = [
  {
    id: "demo-ex-python-sum",
    title: "Two Sum Pair Finder (Python)",
    description:
      "Given two space-separated integers on a single line from standard input, compute and print their sum.",
    instructions:
      "1. Read one line from standard input using input().\n2. Split into two integers.\n3. Print only the integer sum.",
    language: "python",
    starter_code:
      "# Read two space-separated integers and print their sum\na, b = map(int, input().split())\nprint(a + b)\n",
    solution_code:
      "a, b = map(int, input().split())\nprint(a + b)\n",
    difficulty: "beginner",
    time_limit_seconds: 5,
    memory_limit_kb: 128000,
    max_score: 100,
    status: "published",
    sample_test_count: 2,
    hidden_test_count: 2,
    test_cases: [
      {
        id: "tc-py-1",
        exercise: "demo-ex-python-sum",
        name: "Positive Integers",
        stdin: "4 7",
        expected_output: "11",
        is_hidden: false,
        weight: 1,
        order_index: 1,
      },
      {
        id: "tc-py-2",
        exercise: "demo-ex-python-sum",
        name: "Zero & Positive",
        stdin: "0 15",
        expected_output: "15",
        is_hidden: false,
        weight: 1,
        order_index: 2,
      },
      {
        id: "tc-py-3",
        exercise: "demo-ex-python-sum",
        name: "Hidden Negative Numbers",
        stdin: "-12 5",
        expected_output: "-7",
        is_hidden: true,
        weight: 1,
        order_index: 3,
      },
      {
        id: "tc-py-4",
        exercise: "demo-ex-python-sum",
        name: "Hidden Large Values",
        stdin: "100000 250000",
        expected_output: "350000",
        is_hidden: true,
        weight: 1,
        order_index: 4,
      },
    ],
    course_mappings: [
      {
        id: "map-py-1",
        exercise: "demo-ex-python-sum",
        exercise_title: "Two Sum Pair Finder (Python)",
        exercise_language: "python",
        exercise_status: "published",
        course_id: "sample-crs-python-fullstack",
        course_title: "Complete Web Development Bootcamp",
        lesson_title: "Coding Exercise: Two Sum Pair Finder",
        order_index: 3,
        is_required: true,
        is_published: true,
      },
    ],
    created_at: "2026-12-10T09:00:00Z",
    updated_at: "2026-12-10T09:00:00Z",
  },
  {
    id: "demo-ex-js-palindrome",
    title: "Palindrome Checker (JavaScript)",
    description:
      "Read a single word from standard input and print YES if it reads the same forwards and backwards (case-insensitive), otherwise print NO.",
    instructions:
      "1. Read stdin via fs.readFileSync(0, 'utf8').trim().\n2. Normalize case to lowercase.\n3. Print YES or NO.",
    language: "javascript",
    starter_code:
      "const fs = require('fs');\nconst word = fs.readFileSync(0, 'utf8').trim().toLowerCase();\nconst reversed = word.split('').reverse().join('');\nconsole.log(word === reversed ? 'YES' : 'NO');\n",
    solution_code:
      "const fs = require('fs');\nconst word = fs.readFileSync(0, 'utf8').trim().toLowerCase();\nconst reversed = word.split('').reverse().join('');\nconsole.log(word === reversed ? 'YES' : 'NO');\n",
    difficulty: "beginner",
    time_limit_seconds: 5,
    memory_limit_kb: 128000,
    max_score: 100,
    status: "published",
    sample_test_count: 2,
    hidden_test_count: 1,
    test_cases: [
      {
        id: "tc-js-1",
        exercise: "demo-ex-js-palindrome",
        name: "Valid Palindrome",
        stdin: "Racecar",
        expected_output: "YES",
        is_hidden: false,
        weight: 1,
        order_index: 1,
      },
      {
        id: "tc-js-2",
        exercise: "demo-ex-js-palindrome",
        name: "Non-Palindrome",
        stdin: "React",
        expected_output: "NO",
        is_hidden: false,
        weight: 1,
        order_index: 2,
      },
      {
        id: "tc-js-3",
        exercise: "demo-ex-js-palindrome",
        name: "Hidden Single Char",
        stdin: "a",
        expected_output: "YES",
        is_hidden: true,
        weight: 1,
        order_index: 3,
      },
    ],
    course_mappings: [
      {
        id: "map-js-1",
        exercise: "demo-ex-js-palindrome",
        exercise_title: "Palindrome Checker (JavaScript)",
        exercise_language: "javascript",
        exercise_status: "published",
        course_id: "sample-crs-react",
        course_title: "Modern JavaScript & React Architecture",
        lesson_title: "Coding Exercise: Palindrome Checker",
        order_index: 3,
        is_required: true,
        is_published: true,
      },
    ],
    created_at: "2026-12-10T10:00:00Z",
    updated_at: "2026-12-10T10:00:00Z",
  },
  {
    id: "demo-ex-java-factorial",
    title: "Factorial Calculator (Java)",
    description:
      "Read a non-negative integer N (0 <= N <= 12) from standard input and print N! (N factorial).",
    instructions:
      "1. Use Scanner(System.in) to read integer N.\n2. Compute N! using a loop.\n3. Print the result on a single line.",
    language: "java",
    starter_code:
      "import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        long fact = 1;\n        for (int i = 2; i <= n; i++) {\n            fact *= i;\n        }\n        System.out.println(fact);\n    }\n}\n",
    solution_code:
      "import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        long fact = 1;\n        for (int i = 2; i <= n; i++) {\n            fact *= i;\n        }\n        System.out.println(fact);\n    }\n}\n",
    difficulty: "intermediate",
    time_limit_seconds: 5,
    memory_limit_kb: 256000,
    max_score: 100,
    status: "published",
    sample_test_count: 2,
    hidden_test_count: 1,
    test_cases: [
      {
        id: "tc-java-1",
        exercise: "demo-ex-java-factorial",
        name: "Factorial of 5",
        stdin: "5",
        expected_output: "120",
        is_hidden: false,
        weight: 1,
        order_index: 1,
      },
      {
        id: "tc-java-2",
        exercise: "demo-ex-java-factorial",
        name: "Factorial of 0",
        stdin: "0",
        expected_output: "1",
        is_hidden: false,
        weight: 1,
        order_index: 2,
      },
      {
        id: "tc-java-3",
        exercise: "demo-ex-java-factorial",
        name: "Hidden Factorial of 10",
        stdin: "10",
        expected_output: "3628800",
        is_hidden: true,
        weight: 1,
        order_index: 3,
      },
    ],
    course_mappings: [
      {
        id: "map-java-1",
        exercise: "demo-ex-java-factorial",
        exercise_title: "Factorial Calculator (Java)",
        exercise_language: "java",
        exercise_status: "published",
        course_id: "sample-crs-java",
        course_title: "Java Programming and Advanced Concepts",
        lesson_title: "Coding Exercise: Factorial Calculator",
        order_index: 3,
        is_required: true,
        is_published: true,
      },
    ],
    created_at: "2026-12-10T11:00:00Z",
    updated_at: "2026-12-10T11:00:00Z",
  },
];

export function toLearnerCodingExercise(
  adminExercise: AdminCodingExerciseRecord,
  courseId: string
): LearnerCodingExerciseRecord | null {
  if (adminExercise.status !== "published") {
    return null;
  }
  const mapping = adminExercise.course_mappings.find(
    (m) => m.course_id === courseId && m.is_published
  );
  if (!mapping) {
    return null;
  }
  return {
    id: adminExercise.id,
    title: adminExercise.title,
    lesson_title: mapping.lesson_title || adminExercise.title,
    order_index: mapping.order_index,
    description: adminExercise.description,
    instructions: adminExercise.instructions,
    language: adminExercise.language,
    starter_code: adminExercise.starter_code,
    difficulty: adminExercise.difficulty,
    time_limit_seconds: adminExercise.time_limit_seconds,
    memory_limit_kb: adminExercise.memory_limit_kb,
    max_score: adminExercise.max_score,
    sample_test_cases: adminExercise.test_cases
      .filter((tc) => !tc.is_hidden)
      .map((tc) => ({
        id: tc.id,
        name: tc.name,
        stdin: tc.stdin,
        expected_output: tc.expected_output,
        order_index: tc.order_index,
      })),
    hidden_test_count: adminExercise.test_cases.filter((tc) => tc.is_hidden).length,
  };
}
