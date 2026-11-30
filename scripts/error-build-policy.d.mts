export function assertDiagnosticsBuild(
  env: Record<string, string | undefined>,
  command?: string
): { production: boolean; enabled: boolean }
