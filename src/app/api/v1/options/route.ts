import { prisma } from "@/lib/prisma";
import { apiSuccess } from "@/lib/api-server";
import { safeJsonParse } from "@/lib/property-utils";

export async function GET() {
  const rows = await prisma.masterOption.findMany({
    where: { isActive: true },
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
  });

  const grouped: Record<
    string,
    Array<{ id: string; code: string; label: string; meta: Record<string, unknown> | null }>
  > = {};

  for (const row of rows) {
    if (!grouped[row.category]) grouped[row.category] = [];
    grouped[row.category].push({
      id: row.id,
      code: row.code,
      label: row.label,
      meta: safeJsonParse<Record<string, unknown> | null>(row.meta, null),
    });
  }

  return apiSuccess({ options: grouped });
}
