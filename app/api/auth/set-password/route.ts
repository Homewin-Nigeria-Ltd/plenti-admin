import { API_URL } from "@/lib/constant";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, token, password, password_confirmation } = body ?? {};

    const response = await fetch(`${API_URL}/api/admin/set-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        email,
        token,
        password,
        password_confirmation,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const firstFieldError =
        data?.errors && typeof data.errors === "object"
          ? Object.values(data.errors as Record<string, unknown>)
              .flat()
              .find((item): item is string => typeof item === "string" && item.trim().length > 0)
          : undefined;
      return NextResponse.json(
        {
          success: false,
          message:
            (typeof data?.message === "string" && data.message.trim()) ||
            firstFieldError ||
            "Could not set password. The link may have expired or already been used.",
          ...(data?.errors ? { errors: data.errors } : {}),
        },
        { status: response.status },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message:
          (typeof data?.message === "string" && data.message.trim()) ||
          "Password set successfully.",
      },
      { status: response.status },
    );
  } catch (error) {
    console.error("Set password error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Unable to set password right now. Please try again.",
      },
      { status: 500 },
    );
  }
}
