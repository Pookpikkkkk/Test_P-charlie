"use client";

import { useEffect, useState } from "react";
import { AdminLogin, AdminMatching, AdminMatchHistory, AdminPackages, AdminProofReview } from "@/components/admin-panels";
import { AdminMasterData, AdminOrderHistory, AdminTicketHistory } from "@/components/admin-history";
import { ClientBooking } from "@/components/client-booking";
import { ClientMatching, normalizeMatchCheckStatus, type TicketCheckStatus } from "@/components/client-matching";
import { EmailInbox, LookupCenter } from "@/components/client-lookup";
import { IconMail, IconRefresh, IconUser } from "@/components/icons";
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
  { key: "lookup-match", label: "ตรวจสอบข้อมูลการจับคู่ทางธุรกิจ" },
];

const ADMIN_MENU: Array<{ key: AdminPage; label: string }> = [
  { key: "proof", label: "ตรวจสอบหลักฐานการชำระเงิน" },
  { key: "admin-matching", label: "จับคู่ทางธุรกิจ" },
  { key: "packages", label: "จัดการแพ็กเกจตั๋วเข้างาน" },
  { key: "order-history", label: "ประวัติคำสั่งซื้อ" },
  { key: "ticket-history", label: "ประวัติตั๋วเข้างาน" },
  { key: "master", label: "Master data" },
];

function Shell() {
  const { state, actions } = useApp();
  const [role, setRole] = useState<Role>("client");
  const [clientPage, setClientPage] = useState<ClientPage>("booking");
  const [adminPage, setAdminPage] = useState<AdminPage>("proof");
  const [proofFocusId, setProofFocusId] = useState<string | null>(null);
  const [lookupKey, setLookupKey] = useState(0);
  // ตัวนับ key สำหรับรีเซ็ตหน้าประวัติคำสั่งซื้อกลับ SCREEN 1 เมื่อกดเมนูซ้ำขณะเปิดหน้ารายละเอียด
  const [orderHistoryKey, setOrderHistoryKey] = useState(0);
  const [matchPrefill, setMatchPrefill] = useState<{ ticketNumber: string; phone: string } | null>(null);
  const [resumeOrderId, setResumeOrderId] = useState<string | null>(null);
  const [matchingDone, setMatchingDone] = useState(false);
  const [matchingCheckView, setMatchingCheckView] = useState(false);
  const [matchStatusUrl, setMatchStatusUrl] = useState<TicketCheckStatus | null>(null);
  const [matchNavKey, setMatchNavKey] = useState(0);
  const [matchLookupPrefill, setMatchLookupPrefill] = useState<{
    ticketNumber: string;
    phone: string;
  } | null>(null);

  const goClient = (page: ClientPage) => {
    if (page.startsWith("lookup-")) setLookupKey((k) => k + 1);
    if (page === "matching") {
      setMatchPrefill(null);
      setMatchStatusUrl(null);
      setMatchNavKey((k) => k + 1);
    } else {
      setMatchingCheckView(false);
      setMatchingDone(false);
    }
    if (page !== "lookup-match") setMatchLookupPrefill(null);
    if (page === "booking") setResumeOrderId(null);
    setClientPage(page);
    // ผูกหน้ากับ URL (?page=...) เพื่อให้ refresh / เปิดลิงก์โดยตรงกลับมาที่หน้าเดิม
    const url = new URL(window.location.href);
    url.searchParams.delete("status");
    if (page === "booking") url.searchParams.delete("page");
    else url.searchParams.set("page", page);
    window.history.replaceState(null, "", url);
  };

  // อ่านหน้าและสถานะหน้าจอจับคู่จาก URL ตอนเปิด (refresh / เข้าจากลิงก์โดยตรง) และเมื่อกด Back/Forward
  useEffect(() => {
    const applyUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const p = params.get("page");
      if (p && (p === "email" || CLIENT_MENU.some((m) => m.key === p))) {
        setClientPage(p as ClientPage);
        if (p === "matching") {
          setMatchStatusUrl(normalizeMatchCheckStatus(params.get("status")));
          setMatchNavKey((k) => k + 1);
        }
      }
    };
    applyUrl();
    window.addEventListener("popstate", applyUrl);
    return () => window.removeEventListener("popstate", applyUrl);
  }, []);

  const isEmailActive = role === "client" ? clientPage === "email" : adminPage === "email";
  const isMatchCheckChrome =
    role === "client" && clientPage === "matching" && matchingCheckView && !matchingDone;
  const isMatchLookupChrome = role === "client" && clientPage === "lookup-match";

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">ข้ามไปเนื้อหาหลัก</a>
      <header className={`topbar ${role === "admin" ? "topbar-admin" : ""}`}>
        <div className="topbar-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => (role === "client" ? goClient("booking") : setAdminPage("proof"))}
            title="กลับหน้าหลัก"
          >
            <span className="brand-circle">
              <img src="/favicon.svg" alt="Montfort Alumni Business Networking" width={36} height={36} />
            </span>
            <span className="brand-meta">
              <span className="brand-event-name">Montfort Alumni Business Networking</span>
            </span>
          </button>

          <nav className="header-nav" aria-label="เมนูหลัก">
            {role === "client" ? (
              CLIENT_MENU.map((m) => (
                <button
                  key={m.key}
                  type="button"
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
                  type="button"
                  className={
                    adminPage === m.key || (m.key === "admin-matching" && adminPage === "match-history")
                      ? "active"
                      : ""
                  }
                  onClick={() => {
                    // เมื่อกดเมนูประวัติคำสั่งซื้อซ้ำ ให้เพิ่ม key เพื่อบังคับกลับหน้ารายการ SCREEN 1 เสมอ
                    if (m.key === "order-history") setOrderHistoryKey((k) => k + 1);
                    setAdminPage(m.key);
                  }}
                >
                  {m.label}
                </button>
              ))
            ) : (
              <span className="nav-muted">เข้าสู่ระบบผู้ดูแลเพื่อใช้งานเมนู Admin</span>
            )}
          </nav>

          <div className="topbar-right">
            <button
              type="button"
              className={`top-icon-btn ${isEmailActive ? "active" : ""}`}
              onClick={() => (role === "client" ? goClient("email") : setAdminPage("email"))}
              title={`กล่องอีเมลอัตโนมัติ (${state.emailLogs.length})`}
              aria-label="กล่องอีเมลอัตโนมัติ"
            >
              <IconMail size={16} />
            </button>
            <button
              type="button"
              className="top-icon-btn"
              onClick={() => {
                actions.resetDemo();
                setProofFocusId(null);
                setLookupKey((k) => k + 1);
              }}
              title="รีเซ็ตข้อมูลตัวอย่างทั้งหมด"
              aria-label="รีเซ็ตข้อมูลตัวอย่าง"
            >
              <IconRefresh size={15} />
              <span className="reset-label">รีเซ็ตข้อมูลตัวอย่าง</span>
            </button>
            {role === "admin" && state.adminLoggedIn && (
              <button
                type="button"
                className="admin-pill"
                onClick={() => actions.adminLogout()}
                title="คลิกเพื่อออกจากระบบผู้ดูแล"
                aria-label="ออกจากระบบผู้ดูแล (admin)"
              >
                <IconUser size={14} />
                <span>admin</span>
              </button>
            )}
            <div className="role-switch" role="group" aria-label="สลับโหมดผู้ใช้งาน">
              <button type="button" className={role === "client" ? "active" : ""} onClick={() => setRole("client")}>
                Client site
              </button>
              <button type="button" className={role === "admin" ? "active" : ""} onClick={() => setRole("admin")}>
                Admin site
              </button>
            </div>
          </div>
        </div>
      </header>

      {!isFirebaseConfigured && !matchingDone && !isMatchCheckChrome && (
        <div className="proto-strip">
          Prototype Mode · ข้อมูลจำลองเก็บในเครื่อง (พร้อมเชื่อม Firebase เมื่อตั้งค่า <code>.env.local</code>)
          {state.emailLogs.length > 0 && ` · มีอีเมลอัตโนมัติใหม่ ${state.emailLogs.length} ฉบับ`}
        </div>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className={`content ${role === "admin" ? "content-admin" : ""} ${matchingDone ? "content-match-done" : ""} ${isMatchCheckChrome || isMatchLookupChrome ? "content-match-check" : ""}`}
      >
        {role === "client" ? (
          <>
            {clientPage === "booking" && (
              <ClientBooking resumeOrderId={resumeOrderId} onGoLookup={() => goClient("lookup-order")} />
            )}
            {clientPage === "matching" && (
              <ClientMatching
                key={`${matchNavKey}-${matchStatusUrl ?? "idle"}-${matchPrefill?.ticketNumber ?? "blank"}`}
                prefill={matchPrefill}
                initialStatus={matchStatusUrl}
                onGoHome={() => goClient("booking")}
                onGoOrderLookup={() => goClient("lookup-order")}
                onGoMatchLookup={(p) => {
                  goClient("lookup-match");
                  setMatchLookupPrefill(p);
                }}
                onSubmittedChange={setMatchingDone}
                onTicketCheckChange={setMatchingCheckView}
              />
            )}
            {clientPage.startsWith("lookup-") && (
              <LookupCenter
                key={`${clientPage}-${lookupKey}`}
                initialTab={clientPage.replace("lookup-", "") as "order" | "ticket" | "match"}
                initialMatchPrefill={matchLookupPrefill}
                onGoMatching={(target, prefill) => {
                  if (target === "match") {
                    goClient("lookup-match");
                  } else {
                    goClient("matching");
                    setMatchPrefill(prefill ?? null);
                  }
                }}
                onGoOrderLookup={() => goClient("lookup-order")}
                onGoMatchLookup={(p) => {
                  // ใช้ handler เดียวกับปุ่มของ ClientMatching เพื่อพาไป lookup-match พร้อมผลค้นหาของตั๋วใบนั้นทันที
                  goClient("lookup-match");
                  setMatchLookupPrefill(p);
                }}
                onContinuePayment={(orderId) => {
                  setResumeOrderId(orderId);
                  setClientPage("booking");
                }}
              />
            )}
            {clientPage === "email" && <EmailInbox onNav={(page) => goClient(page)} />}
          </>
        ) : state.adminLoggedIn ? (
          <>
            {adminPage === "proof" && (
              <AdminProofReview focusOrderId={proofFocusId} onClearFocus={() => setProofFocusId(null)} />
            )}
            {adminPage === "admin-matching" && <AdminMatching onGoHistory={() => setAdminPage("match-history")} />}
            {adminPage === "match-history" && <AdminMatchHistory onGoQueue={() => setAdminPage("admin-matching")} />}
            {adminPage === "packages" && <AdminPackages />}
            {adminPage === "order-history" && (
              // ผูก key กับ orderHistoryKey เพื่อ remount ล้าง state หน้ารายละเอียด/ตัวกรองเมื่อกดเมนูซ้ำ
              <AdminOrderHistory
                key={orderHistoryKey}
                onInspectProof={(orderId) => {
                  setProofFocusId(orderId);
                  setAdminPage("proof");
                }}
              />
            )}
            {adminPage === "ticket-history" && <AdminTicketHistory />}
            {adminPage === "master" && <AdminMasterData />}
            {adminPage === "email" && (
              <EmailInbox
                onNav={(page) => {
                  // ปุ่มในอีเมลพาไปหน้า client ที่เกี่ยวข้อง
                  setRole("client");
                  goClient(page);
                }}
              />
            )}
          </>
        ) : (
          <AdminLogin />
        )}
      </main>

      {matchingDone || isMatchCheckChrome ? null : role === "client" && clientPage === "booking" ? (
        <footer className="footer footer-rich">
          <div className="footer-inner">
            <div className="footer-grid">
              <div>
                <div className="footer-brand-row">
                  <span className="brand-circle">
                    <img src="/favicon.svg" alt="Montfort Alumni Business Networking" width={44} height={44} />
                  </span>
                  <div>
                    <div className="footer-brand-title">Montfort Alumni</div>
                    <div className="footer-brand-title">Business Networking</div>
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
              <span>
                P&apos;Charlie Prototype · เวลาทั้งหมดตามเครื่องผู้ใช้ (Device timezone)
              </span>
            </div>
          </div>
        </footer>
      ) : (
        <footer className="footer">
          © 2569 Montfort Alumni Business Networking · P&apos;Charlie Prototype · เวลาทั้งหมดตามเครื่องผู้ใช้ (Device timezone)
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
