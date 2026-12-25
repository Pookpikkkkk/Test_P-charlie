import { NextResponse } from "next/server";
import { firebaseConfig, isFirebaseConfigured } from "@/lib/firebase";
import { COLLECTIONS } from "@/lib/schema";

export async function GET() {
  return NextResponse.json({
    firebaseConnected: isFirebaseConfigured,
    projectId: firebaseConfig.projectId,
    database: "Cloud Firestore",
    collections: Object.values(COLLECTIONS),
  });
}
