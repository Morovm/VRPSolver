import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const params = new URLSearchParams();

    if (searchParams.has("status")) params.append("status", searchParams.get("status")!);
    if (searchParams.has("skip")) params.append("skip", searchParams.get("skip")!);
    if (searchParams.has("limit")) params.append("limit", searchParams.get("limit")!);
    if (searchParams.has("delivery_date")) params.append("delivery_date", searchParams.get("delivery_date")!);

    const response = await fetch(`${API_URL}/orders?${params}`, {
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      return NextResponse.json({ error: "Failed to fetch orders" }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Orders proxy error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const response = await fetch(`${API_URL}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      return NextResponse.json({ error: "Failed to create order" }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error("Orders proxy error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

//     if (error) {
//       return NextResponse.json({ error: error.message }, { status: 400 });
//     }

//     return NextResponse.json(data[0], { status: 201 });
//   } catch (error) {
//     return NextResponse.json(
//       { error: "Internal server error" },
//       { status: 500 },
//     );
//   }
// }

export async function POST(request: NextRequest) {
  const body = await request.json();
  // Just return it back to simulate insertion
  return NextResponse.json({ ...body, id: "ORD-999" }, { status: 201 });
}
