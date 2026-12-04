export interface EntityRef { id: string; entity_id: string }
export type Power = "unknown" | "mains" | "battery" | "solar";
export type Transport = "unknown" | "local_direct" | "local_hub" | "cloud" | "hybrid";
export interface EntityRow extends EntityRef {
  name: string; domain: string; device_id: string; config_entry_id: string;
  integration: string; platform: string; area_id: string; labels: string[];
  category: string; disabled: string; hidden: string; flags: string[];
  state: string | null; attributes: Record<string, unknown>; supported_features: number;
  last_updated: string | null; actionable: boolean; actions: string[];
  capabilities: { status: string; snapshot_action_registered: boolean; capture_runtime: string; platform_verified: false; may_wake: string };
}
export interface DeviceRow {
  id: string; name: string; manufacturer: string; model: string; area_id: string;
  labels: string[]; via_device_id: string; config_entries: string[]; integrations: string[]; disabled: string;
}
export interface Recipient {
  id: string; name: string; kind: string; usable: boolean; platform: "unknown"; delivery: "unverified"; attachments: "unverified";
}
export interface Catalog {
  schema_version: 1; snapshot_id: string; generation: number; total: number;
  entities: EntityRow[]; devices: DeviceRow[]; mobile_devices: DeviceRow[];
  recipients: Recipient[]; areas: { id: string; name: string }[]; labels: { id: string; name: string }[];
  next_offset: number | null;
}
export interface CameraSelection {
  ref: EntityRef; capture: EntityRef; live: EntityRef; power: Power; connection: Transport; wake_allowed: boolean; frame_override: number;
  request_budget: number; request_warning_percent: number; power_status: PowerStatus;
  source_config?: { id: string; revision: number };
}
export interface PowerStatus {
  sleep: EntityRef[]; battery: EntityRef[]; charging: EntityRef[]; solar: EntityRef[];
  stale_seconds: number; warning: number; critical: number;
}
export const defaultPowerStatus = (): PowerStatus => ({
  sleep: [], battery: [], charging: [], solar: [], stale_seconds: 86400, warning: 30, critical: 15,
});
type TimeWindow = { start: string; end: string };
export interface Trigger {
  ref?: EntityRef; kind: "state" | "numeric" | "attribute" | "event" | "bus";
  label?: string; event_type?: string;
  from_value: string; to_value: string; attribute: string; duration: number; camera_ids: string[]; threshold: string; comparison: "above" | "below";
}
export interface Profile {
  schema_version: 1; enabled: false; name: string; description: string; site: string; area_id: string;
  group: string; preset: string; mode: "quick" | "advanced"; cameras: CameraSelection[]; primary_camera_id: string; entities: EntityRef[];
  recipient_plan?: { id: string; revision: number };
  triggers: { mode: "ANY" | "ALL"; mapping: "all" | "related" | "explicit"; window: number; items: Trigger[] };
  conditions: { operator: "AND" | "OR"; start: string; end: string; days: number[]; entities: EntityRef[]; state: string; states?: Record<string, string>; debounce: number; cooldown: number; camera_cooldown?: number; unavailable: "block" | "warn" };
  capture: { method: "native" | "existing_script" | "unsupported"; script: EntityRef[]; frames: number; offsets: number[]; timeout: number; retries: number; parallel: boolean; image: "last_valid" | "first_valid"; script_filename_field?: string; script_camera_field?: string };
  storage: { root_id: "managed_default"; retention_days: number; average_jpeg_kb: number; events_per_day: number; quota_mb: number };
  notifications: {
    mode: "push" | "email" | "both" | "archive"; recipients: string[]; email_recipients: string[]; manual_targets: string[];
    mappings: { destination_id: string; device_id: string; platform: "unknown" | "android" | "ios" | "other" }[];
    template: "cam16_classic"; title: string; message: string; progressive: boolean; delivery: "group" | "per_camera"; tag_mode?: "event" | "camera";
    email_attachments: "all" | "last" | "inline" | "links"; email_limit_mb: number;
    quiet: TimeWindow; quiet_exempt: string[];
    pause_hours: number; pause_channel: "both" | "push" | "email"; pause_scope: "profile" | "camera" | "sensor" | "group" | "site" | "global";
  };
  health: {
    enabled: boolean; entities: EntityRef[]; hosts: EntityRef[]; providers: EntityRef[];
    offline_seconds: number; recovery: boolean; alerts: boolean; battery_alerts: boolean;
    recipients: string[]; quiet: TimeWindow; maintenance: TimeWindow;
  };
  actions: EntityRef[];
}
export interface Draft {
  schema_version: 1; id: string; revision: number; step: number; is_template: boolean; created_at: string; updated_at: string; profile: Profile;
}
export interface DraftSummary {
  id: string; revision: number; step: number; is_template: boolean; name: string; group: string; site: string; enabled: false; camera_count: number;
}
export interface DraftListing { schema_version: 1; drafts: DraftSummary[]; defaults: Profile }
export interface Settings {
  schema_version: 1; revision: number;
  values: { pause_hours: number; retention_days: number; offline_seconds: number; power: Power; connection: Transport; mode: "quick" | "advanced" };
}
export interface Validation {
  schema_version: 1; valid_for_review: boolean; activation_allowed: boolean; errors: string[]; rule_errors?: string[]; warnings: string[]; checks: Record<string, string>;
}
export interface DraftResponse { schema_version: 1; draft: Draft; validation: Validation }
export type RuleMode = "disabled" | "evaluate" | "maintenance" | "operate";
export interface RuleSummary {
  id: string; revision: number; draft_revision: number; mode: RuleMode;
  status: string; name: string; can_restore: boolean; updated_at: string;
}
export interface RuleFinding {
  status: string; offset?: number; trigger?: number; rule_id?: string; revision?: number; timestamp?: string; local_timestamp?: string;
  camera_ids?: string[]; suppressed_camera_ids?: string[];
  sources?: { source: string; label: string; timestamp: string }[];
  conditions?: { input: string; result: string }[];
  planned?: { capture: string; destinations: string[]; scripts: string[] };
}
export interface RuleListing { schema_version: 1; rules: RuleSummary[]; recent: RuleFinding[] }
export type LibraryItem =
  | { id: string; revision: number; name: string; kind: "camera"; value: CameraSelection }
  | { id: string; revision: number; name: string; kind: "recipient"; value: Profile["notifications"] };
export type LibraryValue =
  | { name: string; kind: "camera"; value: CameraSelection }
  | { name: string; kind: "recipient"; value: Profile["notifications"] };
export interface ReplaySignal {
  trigger: number; at: number; before: string | null; after: string | null;
  before_attributes?: Record<string, string>; after_attributes?: Record<string, string>;
}
export interface ReplayInput {
  start: string; until: number; signals: ReplaySignal[]; conditions: Record<string, string | null>;
}
export interface ReplayResult { schema_version: 1; simulated: true; results: RuleFinding[] }
export const STEPS = ["General", "Cameras", "Related Entities", "Triggers", "Conditions", "Capture", "Storage", "Notifications", "Health", "Additional Actions", "Test & Validation", "Review & Activate"];
export const PRESETS = ["Custom", "Single Camera Security", "Entrance/Doorbell", "Perimeter Group", "Garage Security", "Technical Monitoring"];
export const ref = (row: EntityRow): EntityRef => ({ id: row.id, entity_id: row.entity_id });

export function relationships(catalog: Catalog, cameraIds: string[]) {
  const cameras = catalog.entities.filter((row) => cameraIds.includes(row.id));
  const deviceIds = new Set(cameras.map((row) => row.device_id).filter(Boolean));
  const devices = catalog.devices.filter((row) => deviceIds.has(row.id));
  const same = catalog.entities.filter((row) => row.device_id && deviceIds.has(row.device_id));
  const suggestions: { entity: EntityRow; provenance: string[] }[] = [];
  const areaIds = new Set(cameras.map((row) => row.area_id).filter(Boolean));
  const labels = new Set(cameras.flatMap((row) => row.labels));
  const entries = new Set(devices.flatMap((row) => row.config_entries));
  for (const entity of catalog.entities) {
    if (same.some((row) => row.id === entity.id) || cameraIds.includes(entity.id)) continue;
    const device = catalog.devices.find((row) => row.id === entity.device_id);
    const provenance: string[] = [];
    if (devices.some((row) => row.via_device_id && row.via_device_id === entity.device_id)) provenance.push("Parent device");
    if (device?.via_device_id && deviceIds.has(device.via_device_id)) provenance.push("Child device");
    if ((device?.config_entries ?? []).some((id) => entries.has(id)) || (entity.config_entry_id && entries.has(entity.config_entry_id))) provenance.push("Shared integration entry");
    if (entity.area_id && areaIds.has(entity.area_id)) provenance.push("Same area");
    if (entity.labels.some((id) => labels.has(id))) provenance.push("Shared label");
    if (provenance.length) suggestions.push({ entity, provenance });
  }
  return { same, suggestions };
}

export function effectiveFrames(profile: Profile, camera: CameraSelection): number {
  if (camera.frame_override) return camera.frame_override;
  return camera.power === "battery" || camera.power === "solar" ? 1 : profile.capture.frames;
}
