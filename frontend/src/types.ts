export interface HomeAssistant {
  user: { id: string; is_admin: boolean };
  callApi(method: string, path: string, parameters?: unknown): Promise<unknown>;
  connection?: { subscribeEvents(callback: (event: unknown) => void, eventType: string): Promise<() => void> };
}

export interface PanelRoute {
  prefix: string;
  path: string;
}

export interface FoundationStatus {
  schema_version: 1;
  integration_version: string;
  milestone: string;
  monitoring_available: true;
}

export function isFoundationStatus(value: unknown): value is FoundationStatus {
  if (!value || typeof value !== "object") return false;
  const status = value as Record<string, unknown>;
  return (
    status.schema_version === 1 &&
    typeof status.integration_version === "string" &&
    typeof status.milestone === "string" &&
    status.monitoring_available === true
  );
}
