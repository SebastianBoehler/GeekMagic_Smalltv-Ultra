import { NextRequest, NextResponse } from "next/server";
import { pingDevice, getDeviceInfo, setBrightness } from "@/lib/device";

export async function GET(req: NextRequest) {
  const ip = req.nextUrl.searchParams.get("ip");
  if (!ip) return NextResponse.json({ error: "ip required" }, { status: 400 });

  const [online, info] = await Promise.all([
    pingDevice(ip),
    getDeviceInfo(ip),
  ]);

  return NextResponse.json({ online, ip, info });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { ip, brightness } = body;

  if (!ip) return NextResponse.json({ error: "ip required" }, { status: 400 });

  if (brightness !== undefined) {
    const ok = await setBrightness(ip, brightness);
    return NextResponse.json({ ok });
  }

  return NextResponse.json({ error: "Nothing to do" }, { status: 400 });
}
