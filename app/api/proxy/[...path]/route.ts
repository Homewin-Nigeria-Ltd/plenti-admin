import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { API_URL } from "@/lib/constant";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const resolvedParams = await params;
  return handleRequest(request, resolvedParams, "GET");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const resolvedParams = await params;
  return handleRequest(request, resolvedParams, "POST");
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const resolvedParams = await params;
  return handleRequest(request, resolvedParams, "PUT");
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const resolvedParams = await params;
  return handleRequest(request, resolvedParams, "PATCH");
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const resolvedParams = await params;
  return handleRequest(request, resolvedParams, "DELETE");
}

function isJsonContentType(contentType: string) {
  return (
    contentType.includes("application/json") ||
    contentType.includes("text/json") ||
    contentType.includes("+json")
  );
}

function isFileContentType(contentType: string) {
  return (
    contentType.includes("text/csv") ||
    contentType.includes("octet-stream") ||
    contentType.includes("spreadsheet") ||
    contentType.includes("excel") ||
    contentType.includes("application/pdf") ||
    contentType.includes("application/zip") ||
    contentType.includes("text/plain")
  );
}

function fileResponse(
  body: BodyInit,
  status: number,
  contentType: string,
  disposition: string | null,
) {
  const headers = new Headers();
  headers.set("Content-Type", contentType || "application/octet-stream");
  if (disposition) headers.set("Content-Disposition", disposition);
  const res = new NextResponse(body, { status, headers });
  if (status === 401) res.cookies.delete("token");
  return res;
}

async function handleRequest(
  request: NextRequest,
  params: { path: string[] },
  method: string,
) {
  try {
    // Get the token from HTTP-only cookie
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    // Build the backend URL
    const path = params.path.join("/");
    const url = `${API_URL}/${path}`;

    // Get query parameters from the request
    const searchParams = request.nextUrl.searchParams.toString();
    const fullUrl = searchParams ? `${url}?${searchParams}` : url;
    const isMultipart = (request.headers.get("content-type") ?? "").includes(
      "multipart/form-data",
    );
    const accept = request.headers.get("accept") || "application/json";

    let response: Response;

    if (isMultipart && method !== "GET" && method !== "DELETE") {
      const incoming = await request.formData();
      const outgoing = new FormData();
      for (const [key, value] of incoming.entries()) {
        if (value instanceof File) {
          const bytes = await value.arrayBuffer();
          outgoing.append(
            key,
            new File([bytes], value.name, { type: value.type }),
          );
        } else {
          outgoing.append(key, value);
        }
      }

      response = await fetch(fullUrl, {
        method,
        headers: {
          Accept: accept,
          Authorization: `Bearer ${token}`,
        },
        body: outgoing,
      });
    } else {
      let body = null;
      if (method !== "GET" && method !== "DELETE") {
        try {
          body = await request.json();
        } catch {
          // No body or invalid JSON
        }
      }

      response = await fetch(fullUrl, {
        method,
        headers: {
          ...(method === "GET" || method === "DELETE"
            ? {}
            : { "Content-Type": "application/json" }),
          Accept: accept,
          Authorization: `Bearer ${token}`,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    }

    const contentType = response.headers.get("content-type") ?? "";
    const disposition = response.headers.get("content-disposition");
    const isJson = isJsonContentType(contentType);
    const isFileResponse =
      !isJson &&
      ((disposition ?? "").includes("attachment") ||
        isFileContentType(contentType));

    if (isFileResponse) {
      const buffer = await response.arrayBuffer();
      return fileResponse(buffer, response.status, contentType, disposition);
    }

    const raw = await response.text();
    let data: unknown;
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      if (!isJson) {
        return fileResponse(raw, response.status, contentType, disposition);
      }
      throw new Error("Proxy received a non-JSON response");
    }

    if (response.status === 401) {
      const res = NextResponse.json(data, { status: 401 });
      res.cookies.delete("token");
      return res;
    }

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Proxy error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 },
    );
  }
}
