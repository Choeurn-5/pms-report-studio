export type RawDatasetKey =
  | "paymentsdb"
  | "reservationdetaileddb"
  | "FullProductList"
  | "chargesdb"
  | "shift_activations";

export type CombinedDatasetKey =
  | "combined_ledger"
  | "combined_reservations"
  | "combined_shifts"
  | "combined_daily"
  | "pos_checks"
  | "night_audit"
  | "breakfast_breakdown"
  | "revenue_analysis"
  | "history_forecast";

export type DatasetKey = RawDatasetKey | CombinedDatasetKey;

export type ColumnType =
  | "string"
  | "number"
  | "currency"
  | "date"
  | "datetime"
  | "boolean"
  | "badge";

export interface DatasetFieldDef {
  key: string;
  label: string;
  type: ColumnType;
  sourceGroup?: string;
  defaultVisible?: boolean;
  filterable?: boolean;
  groupable?: boolean;
  aggregatable?: boolean;
  description?: string;
}

export interface DatasetDefinition {
  key: DatasetKey;
  name: string;
  shortName: string;
  description: string;
  defaultDateField: string;
  dateFields: { key: string; label: string }[];
  fields: DatasetFieldDef[];
}

export interface PropertyConfig {
  id: string;
  name: string;
  code: string;
  pid: string;
  baseUrl: string;
  username: string;
  passwordEncrypted?: string;
  currency: string;
  timezone: string;
  accentColor: string;
  enabled: boolean;
  enabledDatasets: DatasetKey[];
  notes?: string;
  portalSlug?: string;
  productSheetUrl?: string;
  hiddenRoomTypes?: string[];
  textOverrides?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface PublicPropertyConfig {
  id: string;
  name: string;
  code: string;
  pid: string;
  baseUrl: string;
  username: string;
  hasPassword: boolean;
  clientToken?: string;
  sealedToken?: string;
  source?: "firestore" | "env" | "local" | "browser";
  currency: string;
  timezone: string;
  accentColor: string;
  enabled: boolean;
  enabledDatasets: DatasetKey[];
  notes?: string;
  portalSlug?: string;
  productSheetUrl?: string;
  hiddenRoomTypes?: string[];
  textOverrides?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface CalculatedFieldDef {
  id: string;
  key: string;
  label: string;
  expression: string;
  type: "number" | "currency";
}

export type FilterOperator =
  | "contains"
  | "not_contains"
  | "starts_with"
  | "ends_with"
  | "equals"
  | "not_equals"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "in"
  | "is_empty"
  | "is_not_empty";

export interface FilterRule {
  id: string;
  field: string;
  operator: FilterOperator;
  value: string;
}

export type DatePreset =
  | "today"
  | "yesterday"
  | "last_7_days"
  | "last_30_days"
  | "this_month"
  | "last_month"
  | "this_year"
  | "history_forecast_30"
  | "all"
  | "custom";

export type AggregationType = "sum" | "avg" | "min" | "max" | "count" | "distinct";

export type ChartType = "bar" | "line" | "area" | "pie" | "none";

export interface KpiCardConfig {
  id: string;
  label: string;
  field: string;
  aggregation: AggregationType;
  format: "currency" | "number";
}

export interface ReportChartConfig {
  type: ChartType;
  xField: string;
  yField: string;
  aggregation: "sum" | "avg" | "count";
}

export interface ReportTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  dataset: DatasetKey;
  propertyIds: string[]; // empty => all properties
  hiddenPropertyIds?: string[]; // explicit per-property hide list (takes priority)
  clientVisible: boolean;
  dateField: string;
  defaultDatePreset: DatePreset;
  visibleColumns: string[];
  columnAliases: Record<string, string>;
  columnFormats?: Record<string, ColumnType>;
  quickFilterFields?: string[];
  calculatedFields: CalculatedFieldDef[];
  filters: FilterRule[];
  filterLogic: "AND" | "OR";
  groupBy: string | null;
  sortBy: { field: string; desc: boolean } | null;
  chart: ReportChartConfig;
  kpis: KpiCardConfig[];
  createdAt: string;
  updatedAt: string;
}

export type NormalizedRow = Record<string, string | number | boolean | null>;

export interface StorageHealth {
  mode: "firestore" | "local-file" | "stateless";
  persistent: boolean;
  adminAuthEnabled: boolean;
  envSeededCount: number;
  firestoreConfigured?: boolean;
  firestoreError?: string;
}

export type ScheduleFrequency = "daily" | "weekly" | "monthly";
export type ScheduleChannel = "telegram" | "email" | "both";
export type ScheduleDateMode =
  | "yesterday"
  | "today"
  | "last_7_days"
  | "last_month"
  | "this_month";

export interface ReportSchedule {
  id: string;
  name: string;
  propertyId: string;
  templateId: string;
  enabled: boolean;
  frequency: ScheduleFrequency;
  timeOfDay: string; // "HH:MM" in 24h format in schedule timezone
  dayOfWeek?: number; // 0 = Sun ... 6 = Sat (weekly only)
  dayOfMonth?: number; // 1 ... 28 (monthly only)
  timezone: string; // default "Asia/Phnom_Penh"
  dateRangeMode: ScheduleDateMode;
  channel: ScheduleChannel;
  telegramChatIds: string[];
  emailRecipients: string[];
  includePdf: boolean;
  includeLink: boolean;
  lastSentAt?: string;
  lastPeriodKey?: string;
  lastStatus?: "success" | "partial" | "error";
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliverySettings {
  telegramBotTokenEncrypted?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPassEncrypted?: string;
  smtpFrom?: string;
  cronSecretEncrypted?: string;
  updatedAt?: string;
}

export interface DeliveryChannelStatus {
  telegramConfigured: boolean;
  telegramSource?: "admin" | "env" | "none";
  smtpConfigured: boolean;
  smtpSource?: "admin" | "env" | "none";
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpFrom?: string;
  cronSecretConfigured: boolean;
}
