import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAdmin, errorResponse } from "@/lib/api";
import { registrationRequestInclude, toRegistrationRequestView } from "@/lib/registration";

export async function GET(request: Request) {
  try {
    await apiAdmin();
    const url = new URL(request.url);
    const statusParam = url.searchParams.get("status");
    const status = statusParam === "PENDING" || statusParam === "APPROVED" || statusParam === "REJECTED" ? statusParam : undefined;
    const requests = await db.registrationRequest.findMany({
      where: status ? { status } : {},
      include: registrationRequestInclude,
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({ requests: requests.map(toRegistrationRequestView) });
  } catch (error) { return errorResponse(error); }
}
