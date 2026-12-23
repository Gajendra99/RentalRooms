import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { adminOptionSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const items = await prisma.masterOption.findMany({
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
  });

  return apiSuccess({ items });
}

export async function POST(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const body = await readApiBody(req);
  const parsed = adminOptionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid option", 400);
  }

  const code = parsed.data.code.toUpperCase().replace(/[^A-Z0-9_]+/g, "_");
  const option = await prisma.masterOption.upsert({
    where: { category_code: { category: parsed.data.category, code } },
    update: { label: parsed.data.label, isActive: parsed.data.isActive, meta: parsed.data.meta ?? null },
    create: {
      category: parsed.data.category,
      code,
      label: parsed.data.label,
      isActive: parsed.data.isActive,
      meta: parsed.data.meta ?? null,
    },
  });

  return apiSuccess({ option }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return apiError("MISSING_ID", "Option ID is required.", 400);

  await prisma.masterOption.delete({ where: { id } });
  return apiSuccess({ deleted: true });
}
