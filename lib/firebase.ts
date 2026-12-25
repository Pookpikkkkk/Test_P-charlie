import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** ยังไม่ได้แทนค่า config จริง (ยังเป็น placeholder) */
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    !firebaseConfig.apiKey?.startsWith("REPLACE_") &&
    !firebaseConfig.projectId?.startsWith("REPLACE_"),
);

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  app = getApps().length ? getApp() : initializeApp(firebaseConfig!);
  db = getFirestore(app);
  storage = getStorage(app);
}

export function getFirebaseApp(): FirebaseApp {
  if (!app) throw new Error("Firebase ยังไม่ได้ตั้งค่า: กรุณาแก้ไขค่าใน .env.local");
  return app;
}

export function getDb(): Firestore {
  if (!db) throw new Error("Firestore ยังไม่ได้เชื่อมต่อ: กรุณาแทนที่ placeholder ใน .env.local");
  return db;
}

export function getFirebaseStorage(): FirebaseStorage {
  if (!storage) throw new Error("Firebase Storage ยังไม่ได้เชื่อมต่อ");
  return storage;
}

export { firebaseConfig };
