import { NextResponse } from 'next/server';

const DEFAULT_APK_URL =
  'https://expo.dev/artifacts/eas/t5d4CUkEldXzghxqcxz6LuNrqHZz6cfk4L29Wa_vw_k.apk';

export async function GET() {
  const targetUrl = process.env.NEXT_PUBLIC_APK_URL || DEFAULT_APK_URL;
  return NextResponse.redirect(targetUrl, { status: 302 });
}
