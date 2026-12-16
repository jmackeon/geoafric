import { NextResponse } from 'next/server';

const DEFAULT_APK_URL =
  'https://expo.dev/artifacts/eas/oijVBn_FvHOoam-MrMP2Wxw8heQmQ8NR58Q6a61QVHs.apk';

export async function GET() {
  const targetUrl = process.env.NEXT_PUBLIC_APK_URL || DEFAULT_APK_URL;
  return NextResponse.redirect(targetUrl, { status: 302 });
}
