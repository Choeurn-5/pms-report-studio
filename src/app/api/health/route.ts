import { NextResponse } from "next/server";
import { DATASET_LIST } from "@/lib/datasets";
import { readStore } from "@/lib/storage";

export async function GET() {
  const { store, health } = await readStore();
  return NextResponse.json({
    ok: true,
    health,
    propertyCount: store.properties.length,
    templateCount: store.templates.length,
    datasets: DATASET_LIST,
  });
}
