"use client";

import { useState } from "react";
import { AdminLogin, AdminMatching, AdminMatchHistory, AdminPackages, AdminProofReview } from "@/components/admin-panels";
import { AdminMasterData, AdminOrderHistory, AdminTicketHistory } from "@/components/admin-history";
import { ClientBooking } from "@/components/client-booking";
import { ClientMatching } from "@/components/client-matching";
import { EmailInbox, LookupCenter } from "@/components/client-lookup";
import { Badge } from "@/components/common";
import { isFirebaseConfigured } from "@/lib/firebase";
import { EVENT_INFO } from "@/lib/schema";
import { StoreProvider, useApp } from "@/lib/store";

type Role = "client" | "admin";

type ClientPage = "booking" | "matching" | "lookup-order" | "lookup-ticket" | "lookup-match" | "email";
type AdminPage =
  | "proof" | "admin-matching" | "match-history" | "packages"
  | "order-history" | "ticket-history" | "master" | "email";

const CLIENT_MENU: Array<{ key: ClientPage; label: string }> = [
  { key: "booking", label: "จองตั๋วเข้างาน" },
  { key: "matching", label: "จับคู่ทางธุรกิจ" },
  { key: "lookup-order", label: "ตรวจสอบสถานะคำสั่งซื้อ" },
  { key: "lookup-ticket", label: "ตรวจสอบข้อมูลตั๋วเข้างาน" },
  { key: "lookup-match", label: "ตรวจสอบข้อมูลการจับคู่" },
  { key: "email", label: "กล่องอีเมลอัตโนมัติ" },
];

const ADMIN_MENU: Array<{ key: AdminPage; label: string }> = [
  { key: "proof", label: "ตรวจสอบหลักฐานการชำระเงิน" },
  { key: "admin-matching", label: "จับคู่ทางธุรกิจ" },
  { key: "match-history", label: "ประวัติการจับคู่" },
  { key: "packages", label: "จัดการแพ็กเกจตั๋วเข้างาน" },
  { key: "order-history", label: "ประวัติคำสั่งซื้อ" },
  { key: "ticket-history", label: "ประวัติตั๋วเข้างาน" },
  { key: "master", label: "Master data" },
  { key: "email", label: "กล่องอีเมลอัตโนมัติ" },
];

function Shell() {
  const { state, actions } = useApp();
  const [role, setRole] = useState<Role>("client");
  const [clientPage, setClientPage] = useState<ClientPage>("booking");
  const [adminPage, setAdminPage] = useState<AdminPage>("proof");
  const [proofFocusId, setProofFocusId] = useState<string | null>(null);
  const [lookupKey, setLookupKey] = useState(0);
  const [matchPrefill, setMatchPrefill] = useState<{ ticketNumber: string; phone: string } | null>(null);
  const [resumeOrderId, setResumeOrderId] = useState<string | null>(null);

  const goClient = (page: ClientPage) => {
    if (page.startsWith("lookup-")) setLookupKey((k) => k + 1);
    if (page === "matching") setMatchPrefill(null);
    if (page === "booking") setResumeOrderId(null);
    setClientPage(page);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">MC</div>
            <div>
              <div className="brand-title">P&apos;Charlie</div>
              <div className="brand-sub">Montfort Alumni Business Networking</div>
            </div>
          </div>
          <div className="topbar-right">
            <Badge tone={isFirebaseConfigured ? "ok" : "warn"}>
              {isFirebaseConfigured ? "Firebase เชื่อมต่อแล้ว" : "Prototype · ข้อมูลจำลองในเครื่อง"}
            </Badge>
            <div className="role-switch">
              <button className={role === "client" ? "active" : ""} onClick={() => setRole("client")}>
                Client site
              </button>
              <button className={role === "admin" ? "active" : ""} onClick={() => setRole("admin")}>
                Admin site
              </button>
            </div>
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => { actions.resetDemo(); setProofFocusId(null); setLookupKey((k) => k + 1); }}
              title="รีเซ็ตข้อมูลจำลองทั้งหมดกลับเป็นค่าเริ่มต้น"
            >
              ↺ รีเซ็ตข้อมูลตัวอย่าง
            </button>
          </div>
        </div>
      </header>

      <nav className="mainnav">
        <div className="mainnav-inner">
          {role === "client" ? (
            CLIENT_MENU.map((m) => (
              <button
                key={m.key}
                className={clientPage === m.key ? "active" : ""}
                onClick={() => goClient(m.key)}
              >
                {m.label}
              </button>
            ))
          ) : state.adminLoggedIn ? (
            ADMIN_MENU.map((m) => (
              <button
                key={m.key}
                className={adminPage === m.key ? "active" : ""}
                onClick={() => setAdminPage(m.key)}
              >
                {m.label}
              </button>
            ))
          ) : (
            <span className="muted">เข้าสู่ระบบผู้ดูแลเพื่อใช้งานเมนู Admin</span>
          )}
        </div>
      </nav>

      <main className="content">
        {role === "client" ? (
          <>
            {clientPage === "booking" && (
              <ClientBooking resumeOrderId={resumeOrderId} onGoLookup={() => goClient("lookup-order")} />
            )}
            {clientPage === "matching" && <ClientMatching key={matchPrefill?.ticketNumber ?? "blank"} prefill={matchPrefill} />}
            {clientPage.startsWith("lookup-") && (
              <LookupCenter
                key={`${clientPage}-${lookupKey}`}
                initialTab={clientPage.replace("lookup-", "") as "order" | "ticket" | "match"}
                onGoMatching={(target, prefill) => {
                  if (target === "match") {
                    goClient("lookup-match");
                  } else {
                    setMatchPrefill(prefill ?? null);
                    setClientPage("matching");
                  }
                }}
                onContinuePayment={(orderId) => {
                  setResumeOrderId(orderId);
                  setClientPage("booking");
                }}
              />
            )}
            {clientPage === "email" && <EmailInbox />}
          </>
        ) : state.adminLoggedIn ? (
          <>
            {adminPage === "proof" && (
              <AdminProofReview focusOrderId={proofFocusId} onClearFocus={() => setProofFocusId(null)} />
            )}
            {adminPage === "admin-matching" && <AdminMatching onGoHistory={() => setAdminPage("match-history")} />}
            {adminPage === "match-history" && <AdminMatchHistory />}
            {adminPage === "packages" && <AdminPackages />}
            {adminPage === "order-history" && (
              <AdminOrderHistory
                onInspectProof={(orderId) => { setProofFocusId(orderId); setAdminPage("proof"); }}
              />
            )}
            {adminPage === "ticket-history" && <AdminTicketHistory />}
            {adminPage === "master" && <AdminMasterData />}
            {adminPage === "email" && <EmailInbox />}
          </>
        ) : (
          <AdminLogin />
        )}
      </main>

      {role === "client" && clientPage === "booking" ? (
        <footer className="footer footer-rich">
          <div className="footer-inner">
            <div className="footer-grid">
              <div className="footer-brand">
                <div className="brand">
                  <div className="brand-mark">MC</div>
                  <div>
                    <div className="brand-title">Montfort Alumni</div>
                    <div className="brand-title">Business Networking</div>
                  </div>
                </div>
                <p className="footer-tagline">
                  {EVENT_INFO.taglineMain}
                  <br />
                  {EVENT_INFO.taglineSub}
                </p>
              </div>
              <div className="footer-col">
                <h3>บริการ</h3>
                <button type="button" onClick={() => goClient("booking")}>จองตั๋วเข้างาน</button>
                <button type="button" onClick={() => goClient("matching")}>จับคู่ทางธุรกิจ</button>
              </div>
              <div className="footer-col">
                <h3>ตรวจสอบข้อมูล</h3>
                <button type="button" onClick={() => goClient("lookup-order")}>สถานะคำสั่งซื้อ</button>
                <button type="button" onClick={() => goClient("lookup-ticket")}>ข้อมูลตั๋วเข้างาน</button>
                <button type="button" onClick={() => goClient("lookup-match")}>ข้อมูลการจับคู่ทางธุรกิจ</button>
              </div>
              <div className="footer-col">
                <h3>ติดต่อผู้จัดงาน</h3>
                <a href="tel:0800000004">{EVENT_INFO.organizerPhone}</a>
                <a href={`mailto:${EVENT_INFO.organizerEmail}`}>{EVENT_INFO.organizerEmail}</a>
              </div>
            </div>
            <div className="footer-bottom">
              <span>© 2569 Montfort Alumni Business Networking</span>
              <span className="footer-note">
                P&apos;Charlie Prototype · เวลาทั้งหมดตามเครื่องผู้ใช้ (Device timezone) ·
                Cloud Firestore พร้อมเชื่อมต่อเมื่อแทนที่ค่า <code>REPLACE_*</code> ใน <code>web/.env.local</code>
              </span>
            </div>
          </div>
        </footer>
      ) : (
        <footer className="footer">
          P&apos;Charlie Prototype · เวลาทั้งหมดตามเครื่องผู้ใช้ (Device timezone) ·
          Cloud Firestore พร้อมเชื่อมต่อเมื่อแทนที่ค่า <code>REPLACE_*</code> ใน <code>web/.env.local</code>
        </footer>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
