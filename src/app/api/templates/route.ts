import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { DATASET_DEFINITIONS, isTemplateVisibleForProperty } from "@/lib/datasets";
import { readStore, writeStore } from "@/lib/storage";
import type { ReportTemplate } from "@/types/pms";

export async function GET(req: NextRequest) {
  const { store } = await readStore();
  const propertyId = req.nextUrl.searchParams.get("propertyId");
  const clientOnly = req.nextUrl.searchParams.get("clientOnly") === "1";

  const templates = store.templates.filter((t) =>
    isTemplateVisibleForProperty(t, propertyId, { clientOnly })
  );

  return NextResponse.json({ templates });
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Invalid or missing admin passcode" }, { status: 401 });
  }

  const body = (await req.json()) as Partial<ReportTemplate>;
  if (!body.name?.trim() || !body.dataset || !(body.dataset in DATASET_DEFINITIONS)) {
    return NextResponse.json(
      { error: "Template name and valid dataset are required." },
      { status: 400 }
    );
  }

  const { store } = await readStore();
  const now = new Date().toISOString();
  const existingIdx = body.id
    ? store.templates.findIndex((t) => t.id === body.id)
    : -1;
  const existing = existingIdx >= 0 ? store.templates[existingIdx] : undefined;
  const def = DATASET_DEFINITIONS[body.dataset];

  const nextTemplate: ReportTemplate = {
    id: existing?.id || body.id || `tpl-${crypto.randomUUID().slice(0, 8)}`,
    name: body.name.trim(),
    description: body.description?.trim() || "",
    category: body.category?.trim() || "Custom",
    dataset: body.dataset,
    propertyIds: Array.isArray(body.propertyIds) ? body.propertyIds : [],
    hiddenPropertyIds: Array.isArray(body.hiddenPropertyIds)
      ? Array.from(new Set(body.hiddenPropertyIds.filter((x) => typeof x === "string" && x.trim())))
      : existing?.hiddenPropertyIds ?? [],
    clientVisible: body.clientVisible !== false,
    dateField: body.dateField || def.defaultDateField,
    defaultDatePreset: body.defaultDatePreset || "last_30_days",
    visibleColumns:
      Array.isArray(body.visibleColumns) && body.visibleColumns.length > 0
        ? body.visibleColumns
        : def.fields.filter((f) => f.defaultVisible).map((f) => f.key),
    columnAliases: body.columnAliases || {},
    columnFormats: body.columnFormats || {},
    quickFilterFields: Array.isArray(body.quickFilterFields)
      ? body.quickFilterFields
      : undefined,
    calculatedFields: Array.isArray(body.calculatedFields) ? body.calculatedFields : [],
    filters: Array.isArray(body.filters) ? body.filters : [],
    filterLogic: body.filterLogic === "OR" ? "OR" : "AND",
    groupBy: body.groupBy || null,
    sortBy: body.sortBy || null,
    chart: body.chart || {
      type: "bar",
      xField: def.fields.find((f) => f.groupable)?.key || def.fields[0].key,
      yField: def.fields.find((f) => f.aggregatable)?.key || def.fields[0].key,
      aggregation: "sum",
    },
    kpis: Array.isArray(body.kpis) ? body.kpis : [],
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  const nextTemplates = [...store.templates];
  if (existingIdx >= 0) {
    nextTemplates[existingIdx] = nextTemplate;
  } else {
    nextTemplates.unshift(nextTemplate);
  }

  const health = await writeStore({
    ...store,
    templates: nextTemplates,
  });

  return NextResponse.json({ template: nextTemplate, health });
}
