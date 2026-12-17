export interface DemoCredentialEntry {
  role: "super_admin" | "learner";
  label: string;
  email: string;
  password: string;
}

export interface DemoCredentialsConfig {
  superAdmin: DemoCredentialEntry | null;
  learner: DemoCredentialEntry | null;
}

function readEnvValue(key: string): string {
  const raw = (import.meta.env as Record<string, string | undefined>)[key];
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * Resolve demo login credentials ONLY when explicitly provisioned via public
 * frontend demonstration env flags. Never fabricates or exposes backend secrets.
 */
export function getConfiguredDemoCredentials(): DemoCredentialsConfig {
  const adminEmail = readEnvValue("VITE_DEMO_SUPER_ADMIN_EMAIL");
  const adminPassword = readEnvValue("VITE_DEMO_SUPER_ADMIN_PASSWORD");
  const learnerEmail = readEnvValue("VITE_DEMO_LEARNER_EMAIL");
  const learnerPassword = readEnvValue("VITE_DEMO_LEARNER_PASSWORD");

  return {
    superAdmin:
      adminEmail && adminPassword
        ? {
            role: "super_admin",
            label: "Super Admin Demo",
            email: adminEmail,
            password: adminPassword,
          }
        : null,
    learner:
      learnerEmail && learnerPassword
        ? {
            role: "learner",
            label: "Learner Demo",
            email: learnerEmail,
            password: learnerPassword,
          }
        : null,
  };
}
