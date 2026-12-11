export type SupabaseConfig = {
  url: string;
  publishableKey: string;
  secretKey: string;
};

export type IdentitySecrets = {
  recoveryPepper: string;
  rateLimitPepper: string;
};

/**
 * Environment is read lazily so preview builds render without secrets.
 * Identity operations fail closed with a typed config error instead of
 * falling back to a default secret.
 */
export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigurationError";
  }
}

const SUPABASE_CONFIG_NAMES = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
] as const;

/** Names of unset/blank Supabase config variables. Names only, never values. */
export function missingSupabaseConfigNames(
  env: Record<string, string | undefined> = process.env,
): string[] {
  return SUPABASE_CONFIG_NAMES.filter((name) => {
    const value = env[name];
    return value === undefined || value.trim() === "";
  });
}

function readRequired(name: string): string {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") {
    throw new ConfigurationError(`Missing server environment variable: ${name}`);
  }
  return value;
}

export function getSupabaseConfig(): SupabaseConfig {
  return {
    url: readRequired("NEXT_PUBLIC_SUPABASE_URL"),
    publishableKey: readRequired("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    secretKey: readRequired("SUPABASE_SECRET_KEY"),
  };
}

export function tryGetSupabaseConfig(): SupabaseConfig | null {
  try {
    return getSupabaseConfig();
  } catch {
    return null;
  }
}

export function isSupabaseConfigured(): boolean {
  return missingSupabaseConfigNames().length === 0;
}

export function getIdentitySecrets(): IdentitySecrets {
  const recoveryPepper = readRequired("RECOVERY_CODE_PEPPER");
  if (recoveryPepper.length < 32) {
    throw new ConfigurationError("RECOVERY_CODE_PEPPER must be at least 32 characters.");
  }
  const rateLimitPepper = process.env["RATE_LIMIT_PEPPER"] ?? recoveryPepper;
  return { recoveryPepper, rateLimitPepper };
}
