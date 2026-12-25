"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Badge, Card, Empty, Field, OrderSummaryCard, Stepper } from "@/components/common";
import {
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconClock,
  IconCopy,
  IconDownload,
  IconFileText,
  IconMapPin,
  IconTicket,
  IconTrash,
  IconUpload,
} from "@/components/icons";
import { ALL_YEARS_BE, fmtBaht, fmtCountdown, fmtDateTime } from "@/lib/format";
import { ORDER_STATUS, type OrderRecord, type TicketHolder } from "@/lib/schema";
import { useApp } from "@/lib/store";

interface HolderRow extends TicketHolder {
  packageId: string;
  packageName: string;
  unitPrice: number;
  key: string;
}

const BOOKING_STEPS = ["จองตั๋วเข้างาน", "กรอกข้อมูลผู้ถือตั๋ว", "ยืนยันคำสั่งซื้อ", "ชำระเงิน"];

const BANK_ACCOUNT = {
  bankName: "ธนาคารกสิกรไทย (placeholder)",
  accountName: "Montfort Alumni Association",
  accountNumber: "123-4-56789-0",
};

function isHolderDone(h: TicketHolder) {
  return Boolean(h.firstName.trim() && h.lastName.trim() && h.email.trim() && h.phone.trim() && h.graduationYear);
}

function PromptPayQrSvg() {
  return (
    <svg width="164" height="164" viewBox="0 0 164 164" aria-label="QR Code ตัวอย่างสำหรับชำระเงิน">
      <rect width="164" height="164" rx="10" fill="#fff" />
      <rect x="8" y="8" width="148" height="28" rx="6" fill="#113566" />
      <text x="82" y="26" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">
        THAI QR PAYMENT
      </text>
      {/* Simple crisp QR pattern placeholder */}
      <g fill="#182230">
        <rect x="22" y="46" width="32" height="32" rx="3" />
        <rect x="27" y="51" width="22" height="22" rx="2" fill="#fff" />
        <rect x="32" y="56" width="12" height="12" rx="1" fill="#182230" />

        <rect x="110" y="46" width="32" height="32" rx="3" />
        <rect x="115" y="51" width="22" height="22" rx="2" fill="#fff" />
        <rect x="120" y="56" width="12" height="12" rx="1" fill="#182230" />

        <rect x="22" y="114" width="32" height="32" rx="3" />
        <rect x="27" y="119" width="22" height="22" rx="2" fill="#fff" />
        <rect x="32" y="124" width="12" height="12" rx="1" fill="#182230" />

        <rect x="64" y="48" width="8" height="8" />
        <rect x="80" y="48" width="8" height="8" />
        <rect x="96" y="48" width="8" height="8" />
        <rect x="64" y="64" width="16" height="8" />
        <rect x="88" y="64" width="12" height="8" />
        <rect x="24" y="88" width="10" height="8" />
        <rect x="42" y="88" width="12" height="8" />
        <rect x="62" y="84" width="38" height="22" rx="4" fill="#eef3fb" stroke="#1e3a6e" />
        <text x="81" y="99" textAnchor="middle" fill="#1e3a6e" fontSize="9" fontWeight="700">
          PromptPay
        </text>
        <rect x="108" y="88" width="12" height="8" />
        <rect x="128" y="88" width="12" height="8" />
        <rect x="64" y="116" width="10" height="10" />
        <rect x="82" y="116" width="18" height="8" />
        <rect x="110" y="116" width="12" height="12" />
        <rect x="130" y="116" width="12" height="8" />
        <rect x="64" y="136" width="18" height="10" />
        <rect x="90" y="130" width="12" height="16" />
        <rect x="114" y="134" width="28" height="12" />
      </g>
    </svg>
  );
}

function buildTicketPath(W: number, H: number, tearY: number, r: number, n: number, inset: number) {
  const s = inset;
  const dy = Math.sqrt(Math.max(0, n * n - s * s));
  const yTop = Math.max(r + 2, tearY - dy);
  const yBot = Math.min(H - r - 2, tearY + dy);
  const cr = Math.max(0, r - s);
  return [
    `M ${r} ${s}`,
    `L ${W - r} ${s}`,
    `A ${cr} ${cr} 0 0 1 ${W - s} ${r}`,
    `L ${W - s} ${yTop}`,
    `A ${n} ${n} 0 0 0 ${W - s} ${yBot}`,
    `L ${W - s} ${H - r}`,
    `A ${cr} ${cr} 0 0 1 ${W - r} ${H - s}`,
    `L ${r} ${H - s}`,
    `A ${cr} ${cr} 0 0 1 ${s} ${H - r}`,
    `L ${s} ${yBot}`,
    `A ${n} ${n} 0 0 0 ${s} ${yTop}`,
    `L ${s} ${r}`,
    `A ${cr} ${cr} 0 0 1 ${r} ${s}`,
    "Z",
  ].join(" ");
}

function TicketShapeCard({
  isRecommended,
  isVip,
  selected,
  topContent,
  stubContent,
  badge,
}: {
  isRecommended: boolean;
  isVip: boolean;
  selected: boolean;
  topContent: ReactNode;
  stubContent: ReactNode;
  badge?: ReactNode;
}) {
  const uid = useId().replace(/:/g, "");
  const cardRef = useRef<HTMLElement>(null);
  const stubRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<{ w: number; h: number; tearY: number } | null>(null);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const stub = stubRef.current;
    if (!card || !stub) return;

    const measure = () => {
      const w = card.offsetWidth;
      const h = card.offsetHeight;
      const tearY = stub.offsetTop;
      if (w > 0 && h > 0) {
        setGeo((prev) =>
          prev && prev.w === w && prev.h === h && prev.tearY === tearY ? prev : { w, h, tearY },
        );
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(card);
    ro.observe(stub);
    return () => ro.disconnect();
  }, []);

  const notchR = 18;
  const cornerR = 22;
  const strokeW = selected ? 2 : 1.5;
  const inset = strokeW / 2;

  const clipPathD = geo ? buildTicketPath(geo.w, geo.h, geo.tearY, cornerR, notchR, 0) : "";
  const strokePathD = geo ? buildTicketPath(geo.w, geo.h, geo.tearY, cornerR, notchR, inset) : "";

  const bodyGrad = isRecommended
    ? ["#244682", "#132547"]
    : isVip
      ? ["#fffdf7", "#f6efe0"]
      : ["#ffffff", "#f1f4f9"];
  const stripeColor = isRecommended
    ? "rgba(255,255,255,0.045)"
    : isVip
      ? "rgba(161,120,32,0.05)"
      : "rgba(30,58,110,0.03)";
  const stubFill = isRecommended ? "rgba(8,19,40,0.52)" : isVip ? "#eadfc5" : "#e2e8f2";
  const dashColor = isRecommended
    ? "rgba(255,255,255,0.5)"
    : isVip
      ? "rgba(138,93,17,0.4)"
      : "rgba(30,58,110,0.34)";
  const borderColor = selected
    ? "#b31b1b"
    : isRecommended
      ? "#162b52"
      : isVip
        ? "#d6c398"
        : "#cbd5e1";

  const frameInset = 10;
  const frameColor = isRecommended
    ? "rgba(255,255,255,0.2)"
    : isVip
      ? "rgba(161,120,32,0.26)"
      : "rgba(30,58,110,0.14)";

  return (
    <div
      className={`ticket-shadow-wrap ${isRecommended ? "recommended" : ""} ${selected ? "selected" : ""}`}
    >
      <article
        ref={cardRef}
        className={`ticket-card ${isRecommended ? "recommended" : ""} ${isVip && !isRecommended ? "tier-vip" : ""}`}
      >
        {geo && (
          <svg
            className="ticket-bg-svg"
            width={geo.w}
            height={geo.h}
            viewBox={`0 0 ${geo.w} ${geo.h}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="0.18" y2="1">
                <stop offset="0%" stopColor={bodyGrad[0]} />
                <stop offset="100%" stopColor={bodyGrad[1]} />
              </linearGradient>
              <pattern
                id={`pat-${uid}`}
                width="16"
                height="16"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-35)"
              >
                <rect width="6" height="16" fill={stripeColor} />
              </pattern>
              <clipPath id={`clip-${uid}`}>
                <path d={clipPathD} />
              </clipPath>
            </defs>

            {/* Clipped ticket body + stub (notches stay 100% transparent) */}
            <g clipPath={`url(#clip-${uid})`}>
              <rect x="0" y="0" width={geo.w} height={geo.h} fill={`url(#bg-${uid})`} />
              <rect x="0" y="0" width={geo.w} height={geo.h} fill={`url(#pat-${uid})`} />
              <rect
                x="0"
                y={geo.tearY}
                width={geo.w}
                height={Math.max(0, geo.h - geo.tearY)}
                fill={stubFill}
              />
              {/* Subtle inner printed border frame above tear line */}
              <rect
                x={frameInset}
                y={frameInset}
                width={Math.max(0, geo.w - frameInset * 2)}
                height={Math.max(0, geo.tearY - frameInset * 2)}
                rx="14"
                fill="none"
                stroke={frameColor}
                strokeWidth="1"
              />
            </g>

            {/* Perforated dashed line from left notch center apex to right notch center apex */}
            <line
              x1={notchR}
              y1={geo.tearY}
              x2={Math.max(notchR, geo.w - notchR)}
              y2={geo.tearY}
              stroke={dashColor}
              strokeWidth="2"
              strokeDasharray="6 6"
              strokeLinecap="round"
            />

            {/* Single continuous outer border stroke curving into both 18px semicircular notches */}
            <path
              d={strokePathD}
              fill="none"
              stroke={borderColor}
              strokeWidth={strokeW}
            />
          </svg>
        )}

        {badge}

        {/* Background ticket watermark artwork */}
        <svg
          className="ticket-watermark"
          width="190"
          height="130"
          viewBox="0 0 190 130"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M14 14C14 8.477 18.477 4 24 4H166C171.523 4 176 8.477 176 14V45C165.507 45 157 53.507 157 64C157 74.493 165.507 83 176 83V116C176 121.523 171.523 126 166 126H24C18.477 126 14 121.523 14 116V83C24.493 83 33 74.493 33 64C33 53.507 24.493 45 14 45V14Z"
            fill="currentColor"
          />
          <line x1="128" y1="16" x2="128" y2="114" stroke="#000" strokeOpacity="0.22" strokeWidth="3" strokeDasharray="6 6" />
          <circle cx="80" cy="65" r="24" stroke="#000" strokeOpacity="0.18" strokeWidth="4" />
        </svg>

        <div className="ticket-top">{topContent}</div>
        <div ref={stubRef} className="ticket-stub">
          {stubContent}
        </div>
      </article>
    </div>
  );
}

export function ClientBooking({
  onGoLookup,
  resumeOrderId,
}: {
  onGoLookup: () => void;
  resumeOrderId?: string | null;
}) {
  const { state, actions, now } = useApp();
  const [screen, setScreen] = useState<"home" | "flow">("home");
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [step, setStep] = useState(1); // 1=กรอกข้อมูล, 2=ยืนยันคำสั่งซื้อ, 3=ชำระเงิน
  const [holders, setHolders] = useState<HolderRow[]>([]);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [buyer, setBuyer] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [linkedHolderKey, setLinkedHolderKey] = useState<string | undefined>();
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [ticketsExpanded, setTicketsExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!resumeOrderId) return;
    const order = state.orders.find((o) => o.id === resumeOrderId);
    if (!order) return;
    setActiveOrder(order);
    setScreen("flow");
    setStep(3);
    setSubmitted(false);
    setFile(null);
    setFilePreview(null);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeOrderId]);

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setFilePreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setFilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const visiblePackages = useMemo(
    () => state.packages.filter((p) => p.isActive && p.saleStatus === "เปิดขาย"),
    [state.packages],
  );
  const totalTickets = Object.values(selection).reduce((a, b) => a + b, 0);
  const totalPrice = visiblePackages.reduce(
    (sum, p) => sum + (selection[p.id] ?? 0) * p.pricePerTicket,
    0,
  );

  const summaryItems = useMemo(() => {
    if (step === 3 && activeOrder) {
      return activeOrder.items.map((i) => ({
        id: i.packageId,
        name: i.packageName,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      }));
    }
    return visiblePackages
      .filter((p) => (selection[p.id] ?? 0) > 0)
      .map((p) => ({
        id: p.id,
        name: p.name,
        quantity: selection[p.id] ?? 0,
        unitPrice: p.pricePerTicket,
      }));
  }, [step, activeOrder, visiblePackages, selection]);

  const holderGroups = useMemo(() => {
    const map = new Map<string, { packageId: string; packageName: string; rows: Array<{ row: HolderRow; index: number }> }>();
    holders.forEach((row, index) => {
      if (!map.has(row.packageId)) {
        map.set(row.packageId, { packageId: row.packageId, packageName: row.packageName, rows: [] });
      }
      map.get(row.packageId)!.rows.push({ row, index });
    });
    return Array.from(map.values());
  }, [holders]);

  function setQty(packageId: string, qty: number) {
    const pkg = visiblePackages.find((p) => p.id === packageId);
    if (!pkg) return;
    const max = pkg.totalTickets - pkg.soldCount;
    setSelection((prev) => ({ ...prev, [packageId]: Math.max(0, Math.min(qty, max)) }));
  }

  function startBooking() {
    if (totalTickets === 0) return;
    const rows: HolderRow[] = [];
    const expandedInit: Record<string, boolean> = {};
    let firstPkg = true;
    for (const pkg of visiblePackages) {
      const qty = selection[pkg.id] ?? 0;
      if (qty > 0) {
        expandedInit[pkg.id] = firstPkg;
        firstPkg = false;
      }
      for (let i = 1; i <= qty; i++) {
        rows.push({
          key: `${pkg.id}-${i}`,
          packageId: pkg.id,
          packageName: pkg.name,
          unitPrice: pkg.pricePerTicket,
          firstName: "",
          lastName: "",
          email: "",
          phone: "",
          graduationYear: 2569,
        });
      }
    }
    setHolders(rows);
    setOpenGroups(expandedInit);
    setBuyer({ firstName: "", lastName: "", email: "", phone: "" });
    setLinkedHolderKey(undefined);
    setStep(1);
    setScreen("flow");
    setError(null);
    setSubmitted(false);
  }

  /** แก้ผู้ถือตั๋วที่ถูกเลือกเป็นผู้สั่งซื้อ → ซิงก์ข้อมูลทั้งคู่ (Q3, Q5) */
  function updateHolder(key: string, patch: Partial<HolderRow>) {
    setHolders((prev) =>
      prev.map((h) => {
        const next = h.key === key ? { ...h, ...patch } : h;
        if (linkedHolderKey === key) {
          setBuyer({
            firstName: next.firstName,
            lastName: next.lastName,
            email: next.email,
            phone: next.phone,
          });
        }
        return next;
      }),
    );
  }

  /** แก้ผู้สั่งซื้อ → อัปเดตผู้ถือตั๋วที่ลิงก์กลับด้วย */
  function updateBuyer(patch: Partial<typeof buyer>) {
    const next = { ...buyer, ...patch };
    setBuyer(next);
    if (linkedHolderKey) {
      setHolders((prev) => prev.map((h) => (h.key === linkedHolderKey ? { ...h, ...next } : h)));
    }
  }

  function chooseBuyerHolder(key: string) {
    const nextKey = linkedHolderKey === key ? undefined : key;
    setLinkedHolderKey(nextKey);
    const h = holders.find((x) => x.key === nextKey);
    if (h) {
      setBuyer({ firstName: h.firstName, lastName: h.lastName, email: h.email, phone: h.phone });
    }
  }

  const completedHolders = holders.filter(isHolderDone).length;
  const buyerComplete = Boolean(
    buyer.firstName.trim() && buyer.lastName.trim() && buyer.email.trim() && buyer.phone.trim(),
  );
  const progress = holders.length ? Math.round((completedHolders / holders.length) * 100) : 0;

  function goConfirm() {
    if (completedHolders !== holders.length) {
      // เปิดกลุ่มที่ยังไม่ครบให้ผู้ใช้เห็นทันที
      const nextOpen = { ...openGroups };
      holderGroups.forEach((g) => {
        if (g.rows.some(({ row }) => !isHolderDone(row))) nextOpen[g.packageId] = true;
      });
      setOpenGroups(nextOpen);
      setError("กรุณากรอกข้อมูลผู้ถือตั๋วให้ครบทุกช่องที่มีเครื่องหมาย *");
      return;
    }
    if (!buyerComplete) {
      setError("กรุณากรอกข้อมูลผู้สั่งซื้อ / ผู้ติดต่อให้ครบทุกช่องที่มีเครื่องหมาย *");
      return;
    }
    setError(null);
    // ย่อทุกกลุ่มเป็น default ในหน้ายืนยันตาม Figma 427:2350
    const collapsed: Record<string, boolean> = {};
    holderGroups.forEach((g) => {
      collapsed[g.packageId] = false;
    });
    setOpenGroups(collapsed);
    setStep(2);
  }

  function confirmOrder() {
    if (!buyerComplete) {
      setError("กรุณากรอกข้อมูลผู้สั่งซื้อ/ผู้ติดต่อให้ครบทุกช่อง *");
      return;
    }
    const order = actions.createOrder({
      buyer,
      ticketHolders: holders.map(({ firstName, lastName, email, phone, graduationYear }) => ({
        firstName,
        lastName,
        email,
        phone,
        graduationYear,
      })),
      items: Object.entries(selection)
        .filter(([, q]) => q > 0)
        .map(([packageId, quantity]) => ({ packageId, quantity })),
    });
    actions.startPaymentTimer(order.id);
    setActiveOrder(order);
    setTicketsExpanded(false);
    setFile(null);
    setError(null);
    setStep(3);
  }

  async function confirmPayment() {
    if (!activeOrder || !file) {
      setError("กรุณาอัปโหลดหลักฐานการชำระเงินก่อนยืนยัน");
      return;
    }
    const err = await actions.submitProof(activeOrder.id, file);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setSubmitted(true);
  }

  function copyText(text: string, label: string) {
    navigator.clipboard?.writeText(text);
    setCopied(label);
    window.setTimeout(() => setCopied((c) => (c === label ? null : c)), 2200);
  }

  function pickFile(f: File | null) {
    if (!f) return;
    setFile(f);
    setError(null);
  }

  const liveOrder = activeOrder ? state.orders.find((o) => o.id === activeOrder.id) : undefined;
  const deadlineMs = liveOrder?.paymentDeadlineAtMs;
  const remainingMs = deadlineMs ? Math.max(0, deadlineMs - now) : 0;
  const urgent = Boolean(deadlineMs && remainingMs < 5 * 60 * 1000);
  const expired = Boolean(deadlineMs && now >= deadlineMs && liveOrder?.status === ORDER_STATUS.AWAITING_PAYMENT);
  const cancelled = liveOrder?.status === ORDER_STATUS.CANCELLED;
  const myProofs = activeOrder ? state.proofs.filter((p) => p.orderId === activeOrder.id) : [];

  /* =========================================================
     Screen 1: หน้าหลักเลือกแพ็กเกจ (Figma 259:403)
     ========================================================= */
  if (screen === "home") {
    const venueParts = state.event.venue.split("(");
    const venueMain = venueParts[0].trim();
    const venueSub = venueParts[1] ? `(${venueParts[1]}` : "";

    return (
      <>
        <section className="hero-card">
          <h1>{state.event.name}</h1>
          <p className="hero-tagline">{state.event.tagline}</p>
          <div className="hero-meta-grid">
            <div className="hero-meta-item">
              <span className="hero-meta-icon"><IconCalendar size={20} /></span>
              <div>
                <div className="hero-meta-label">วันที่จัดงาน</div>
                <div className="hero-meta-val">{state.event.date}</div>
              </div>
            </div>
            <div className="hero-meta-item">
              <span className="hero-meta-icon"><IconClock size={20} /></span>
              <div>
                <div className="hero-meta-label">เวลาจัดงาน</div>
                <div className="hero-meta-val">{state.event.time}</div>
              </div>
            </div>
            <div className="hero-meta-item span-2">
              <span className="hero-meta-icon"><IconMapPin size={20} /></span>
              <div>
                <div className="hero-meta-label">สถานที่จัดงาน</div>
                <div className="hero-meta-val">
                  {venueMain} {venueSub && <small>{venueSub}</small>}
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="section-intro">
          <h2>แพ็กเกจตั๋วเข้างาน</h2>
          <p>เลือกตั๋วที่ใช่สำหรับคุณและเพื่อน ๆ ศิษย์เก่ามงฟอร์ต แล้วกดดำเนินการต่อเพื่อกรอกข้อมูลและชำระเงินได้เลย</p>
        </div>

        {visiblePackages.length === 0 ? (
          <Empty>ยังไม่มีแพ็กเกจที่เปิดขาย</Empty>
        ) : (
          <div className="pkg-grid">
            {visiblePackages.map((p, idx) => {
              const qty = selection[p.id] ?? 0;
              const remaining = p.totalTickets - p.soldCount;
              const isVip = p.name.toUpperCase().includes("VIP");
              const ticketCode = `MC-${String(idx + 1).padStart(2, "0")}-${p.name.slice(0, 3).toUpperCase()}`;
              return (
                <TicketShapeCard
                  key={p.id}
                  isRecommended={p.isRecommended}
                  isVip={isVip && !p.isRecommended}
                  selected={qty > 0}
                  badge={p.isRecommended ? <span className="ticket-rec-badge">แนะนำ</span> : undefined}
                  topContent={
                    <>
                      <div className="ticket-admit-row">
                        <span>ADMIT ONE</span>
                        <span>{ticketCode}</span>
                      </div>
                      <div className="ticket-name-row">
                        <span className="ticket-dot"><IconTicket size={15} /></span>
                        <h3>{p.name}</h3>
                      </div>
                      <div className="ticket-price">
                        {p.pricePerTicket.toLocaleString("th-TH")} <small>บาท / ใบ</small>
                      </div>
                      <span className="ticket-quota">คงเหลือ {remaining} / {p.totalTickets} ใบ</span>
                      <div className="ticket-divider" />
                      <div className="ticket-benefits-label">สิทธิ์ที่จะได้รับ</div>
                      <ul className="ticket-benefits">
                        {p.benefits.map((b, i) => (
                          <li key={i} style={{ fontWeight: b.bold ? 700 : 400 }}>
                            <IconCheck size={16} />
                            <span>{b.text}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  }
                  stubContent={
                    <>
                      <div className="ticket-stub-meta" aria-hidden="true">
                        <span>MONTFORT ALUMNI · 2569</span>
                        <span className="ticket-barcode">
                          <i className="w2" /><i className="sp" /><i /><i /><i className="sp" />
                          <i className="w2" /><i /><i className="sp" /><i /><i className="w2" />
                          <i className="sp" /><i /><i /><i className="w2" />
                        </span>
                      </div>
                      {qty === 0 ? (
                        <button
                          type="button"
                          className="btn btn-stub"
                          disabled={remaining <= 0}
                          onClick={() => setQty(p.id, 1)}
                        >
                          {remaining <= 0 ? "ตั๋วหมดแล้ว" : "เลือกแพ็กเกจนี้"}
                        </button>
                      ) : (
                        <div className="qty-control-stub" aria-label={`จำนวนแพ็กเกจ ${p.name}`}>
                          <button type="button" onClick={() => setQty(p.id, qty - 1)} aria-label="ลดจำนวน">−</button>
                          <b>{qty} ใบ</b>
                          <button
                            type="button"
                            onClick={() => setQty(p.id, qty + 1)}
                            disabled={qty >= remaining}
                            aria-label="เพิ่มจำนวน"
                          >
                            +
                          </button>
                        </div>
                      )}
                    </>
                  }
                />
              );
            })}
          </div>
        )}

        <div className={`selection-bar ${totalTickets > 0 ? "active" : ""}`}>
          <div>
            <div>
              เลือกแล้ว <b>{totalTickets}</b> ใบ · ยอดรวม <b className="amount">{fmtBaht(totalPrice)}</b>
            </div>
            {summaryItems.length > 0 && (
              <div className="selection-chips">
                {summaryItems.map((item) => (
                  <Badge key={item.id} tone="navy">
                    {item.name} × {item.quantity}
                  </Badge>
                ))}
              </div>
            )}
          </div>
          <button type="button" className="btn btn-primary" disabled={totalTickets === 0} onClick={startBooking}>
            ดำเนินการจองตั๋ว →
          </button>
        </div>
      </>
    );
  }

  /* =========================================================
     Screen 2–4: Flow (Step 2 กรอกข้อมูล / Step 3 ยืนยัน / Step 4 ชำระเงิน)
     ========================================================= */
  return (
    <>
      <Stepper steps={BOOKING_STEPS} current={step} startNumber={1} />

      {/* ---------------- Step 2: กรอกข้อมูลผู้ถือตั๋ว (427:791) ---------------- */}
      {step === 1 && (
        <>
          <div className="page-head">
            <div>
              <h1>กรอกข้อมูลผู้ถือตั๋ว</h1>
              <p>
                คำสั่งซื้อนี้มี {holderGroups.length} แพ็กเกจ รวม {holders.length} ใบ กรอกข้อมูลให้ครบทุกกลุ่มก่อนไปขั้นถัดไป ·{" "}
                <span className="req">*</span> จำเป็นต้องกรอก
              </p>
            </div>
          </div>

          <div className="progress-wrap">
            <div className="progress-bar">
              <div style={{ width: `${progress}%` }} />
            </div>
            <div className="progress-label">
              กรอกแล้ว {completedHolders} คน จาก {holders.length} คน ({progress}%)
            </div>
          </div>

          <div className="flow-layout">
            <div>
              <Card
                title="ข้อมูลผู้สั่งซื้อ / ผู้ติดต่อ"
                subtitle={
                  linkedHolderKey
                    ? "ซิงก์กับผู้ถือตั๋วที่เลือกไว้ แก้ที่ใดที่หนึ่งข้อมูลทั้งสองจะอัปเดตตรงกัน"
                    : "กรอกข้อมูลผู้ติดต่อ หรือติ๊กเลือกจากผู้ถือตั๋วด้านล่างได้เลย"
                }
              >
                <div className="form-grid" style={{ marginBottom: 0 }}>
                  <Field label="ชื่อ" required>
                    <input value={buyer.firstName} onChange={(e) => updateBuyer({ firstName: e.target.value })} placeholder="กรอกชื่อ" />
                  </Field>
                  <Field label="นามสกุล" required>
                    <input value={buyer.lastName} onChange={(e) => updateBuyer({ lastName: e.target.value })} placeholder="กรอกนามสกุล" />
                  </Field>
                  <Field label="Email (ใช้รับผลตรวจชำระเงิน)" required>
                    <input type="email" value={buyer.email} onChange={(e) => updateBuyer({ email: e.target.value })} placeholder="name@example.com" />
                  </Field>
                  <Field label="เบอร์โทรศัพท์" required>
                    <input value={buyer.phone} onChange={(e) => updateBuyer({ phone: e.target.value })} placeholder="08xxxxxxxx" />
                  </Field>
                </div>
              </Card>

              {holderGroups.map((group) => {
                const doneCount = group.rows.filter(({ row }) => isHolderDone(row)).length;
                const allDone = doneCount === group.rows.length;
                const anyStarted = group.rows.some(
                  ({ row }) => row.firstName || row.lastName || row.email || row.phone,
                );
                const isOpen = Boolean(openGroups[group.packageId]);
                const firstNum = group.rows[0].index + 1;
                const lastNum = group.rows[group.rows.length - 1].index + 1;
                const rangeText =
                  firstNum === lastNum
                    ? `ข้อมูลผู้ถือตั๋วคนที่ ${firstNum} (1 ใบ)`
                    : `ข้อมูลผู้ถือตั๋วคนที่ ${firstNum}-${lastNum} (${group.rows.length} ใบ)`;
                const tabClass =
                  group.packageName.toUpperCase() === "PREMIUM"
                    ? "pkg-premium"
                    : group.packageName.toUpperCase() === "VIP"
                      ? "pkg-vip"
                      : "";

                return (
                  <div className="acc-group" key={group.packageId}>
                    <button
                      type="button"
                      className="acc-header"
                      onClick={() =>
                        setOpenGroups((prev) => ({ ...prev, [group.packageId]: !isOpen }))
                      }
                    >
                      <div className="acc-header-top">
                        <span className={`acc-pkg-tab ${tabClass}`}>{group.packageName}</span>
                        <span className="acc-header-right">
                          <Badge tone={allDone ? "ok" : anyStarted ? "warn" : "neutral"}>
                            {allDone ? "กรอกเสร็จสิ้น" : anyStarted ? "กำลังกรอก" : "ยังไม่กรอก"}
                          </Badge>
                          {isOpen ? <IconChevronUp size={20} /> : <IconChevronDown size={20} />}
                        </span>
                      </div>
                      <span className="acc-header-sub">{rangeText}</span>
                    </button>

                    {isOpen && (
                      <div className="acc-body">
                        {group.rows.map(({ row, index }) => (
                          <div className="holder-inner" key={row.key}>
                            <div className="holder-inner-head">
                              <span>ข้อมูลผู้ถือตั๋วคนที่ {index + 1}</span>
                              {isHolderDone(row) && <Badge tone="ok">✓ ครบแล้ว</Badge>}
                            </div>
                            <div className="form-grid">
                              <Field label="ชื่อ" required>
                                <input
                                  value={row.firstName}
                                  onChange={(e) => updateHolder(row.key, { firstName: e.target.value })}
                                  placeholder="กรอกชื่อ"
                                />
                              </Field>
                              <Field label="นามสกุล" required>
                                <input
                                  value={row.lastName}
                                  onChange={(e) => updateHolder(row.key, { lastName: e.target.value })}
                                  placeholder="กรอกนามสกุล"
                                />
                              </Field>
                              <Field label="Email" required>
                                <input
                                  type="email"
                                  value={row.email}
                                  onChange={(e) => updateHolder(row.key, { email: e.target.value })}
                                  placeholder="name@example.com"
                                />
                              </Field>
                              <Field label="เบอร์โทรศัพท์" required>
                                <input
                                  value={row.phone}
                                  onChange={(e) => updateHolder(row.key, { phone: e.target.value })}
                                  placeholder="08xxxxxxxx"
                                />
                              </Field>
                              <Field label="ปีที่จบการศึกษา (พ.ศ.)" required>
                                <select
                                  value={row.graduationYear}
                                  onChange={(e) =>
                                    updateHolder(row.key, { graduationYear: Number(e.target.value) })
                                  }
                                >
                                  {ALL_YEARS_BE.map((y) => (
                                    <option key={y} value={y}>{y}</option>
                                  ))}
                                </select>
                              </Field>
                            </div>
                            <div className="holder-inner-foot">
                              <label className="check-inline">
                                <input
                                  type="checkbox"
                                  checked={linkedHolderKey === row.key}
                                  onChange={() => chooseBuyerHolder(row.key)}
                                />
                                ใช้ข้อมูลนี้เป็นผู้สั่งซื้อ / ผู้ติดต่อ
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {error && <p className="alert err" role="alert">{error}</p>}
              <div className="actions-row">
                <button type="button" className="btn btn-ghost" onClick={() => setScreen("home")}>
                  ย้อนกลับ
                </button>
                <button type="button" className="btn btn-primary" onClick={goConfirm}>
                  ยืนยันการกรอกข้อมูล
                </button>
              </div>
            </div>

            <OrderSummaryCard items={summaryItems} totalTickets={totalTickets} totalPrice={totalPrice} />
          </div>
        </>
      )}

      {/* ---------------- Step 3: ยืนยันคำสั่งซื้อ (427:2350) ---------------- */}
      {step === 2 && (
        <>
          <div className="page-head">
            <div>
              <h1>ยืนยันคำสั่งซื้อ</h1>
              <p>ตรวจสอบรายการและข้อมูลผู้ถือตั๋วให้ถูกต้องก่อนไปชำระเงิน (แก้ไขได้ แต่เพิ่มรายการตั๋วไม่ได้)</p>
            </div>
          </div>

          <div className="flow-layout">
            <div>
              <div className="section-card">
                <div className="section-card-head">ข้อมูลผู้สั่งซื้อ / ผู้ติดต่อ</div>
                <div className="section-card-body">
                  <div className="form-grid" style={{ marginBottom: 0 }}>
                    <Field label="ชื่อ" required>
                      <input value={buyer.firstName} onChange={(e) => updateBuyer({ firstName: e.target.value })} />
                    </Field>
                    <Field label="นามสกุล" required>
                      <input value={buyer.lastName} onChange={(e) => updateBuyer({ lastName: e.target.value })} />
                    </Field>
                    <Field label="Email" required>
                      <input type="email" value={buyer.email} onChange={(e) => updateBuyer({ email: e.target.value })} />
                    </Field>
                    <Field label="เบอร์โทรศัพท์" required>
                      <input value={buyer.phone} onChange={(e) => updateBuyer({ phone: e.target.value })} />
                    </Field>
                  </div>
                </div>
              </div>

              {holderGroups.map((group) => {
                const isOpen = Boolean(openGroups[group.packageId]);
                const firstNum = group.rows[0].index + 1;
                const lastNum = group.rows[group.rows.length - 1].index + 1;
                const rangeText =
                  firstNum === lastNum
                    ? `ข้อมูลผู้ถือตั๋วคนที่ ${firstNum} (1 ใบ)`
                    : `ข้อมูลผู้ถือตั๋วคนที่ ${firstNum}-${lastNum} (${group.rows.length} ใบ)`;
                const tabClass =
                  group.packageName.toUpperCase() === "PREMIUM"
                    ? "pkg-premium"
                    : group.packageName.toUpperCase() === "VIP"
                      ? "pkg-vip"
                      : "";

                return (
                  <div className="acc-group" key={group.packageId}>
                    <button
                      type="button"
                      className="acc-header"
                      onClick={() =>
                        setOpenGroups((prev) => ({ ...prev, [group.packageId]: !isOpen }))
                      }
                    >
                      <div className="acc-header-top">
                        <span className={`acc-pkg-tab ${tabClass}`}>{group.packageName}</span>
                        <span className="acc-header-right">
                          <Badge tone="ok">กรอกเสร็จสิ้น</Badge>
                          {isOpen ? <IconChevronUp size={20} /> : <IconChevronDown size={20} />}
                        </span>
                      </div>
                      <span className="acc-header-sub">{rangeText}</span>
                    </button>
                    {isOpen && (
                      <div className="acc-body">
                        {group.rows.map(({ row, index }) => (
                          <div className="holder-inner" key={row.key}>
                            <div className="holder-inner-head">
                              <span>ผู้ถือตั๋วคนที่ {index + 1}</span>
                              <span className="small">ปีจบ {row.graduationYear}</span>
                            </div>
                            <div className="form-grid" style={{ marginBottom: 0 }}>
                              <Field label="ชื่อ" required>
                                <input value={row.firstName} onChange={(e) => updateHolder(row.key, { firstName: e.target.value })} />
                              </Field>
                              <Field label="นามสกุล" required>
                                <input value={row.lastName} onChange={(e) => updateHolder(row.key, { lastName: e.target.value })} />
                              </Field>
                              <Field label="Email" required>
                                <input type="email" value={row.email} onChange={(e) => updateHolder(row.key, { email: e.target.value })} />
                              </Field>
                              <Field label="เบอร์โทรศัพท์" required>
                                <input value={row.phone} onChange={(e) => updateHolder(row.key, { phone: e.target.value })} />
                              </Field>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {error && <p className="alert err" role="alert">{error}</p>}
              <div className="actions-row">
                <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>
                  ย้อนกลับ
                </button>
                <button type="button" className="btn btn-primary" onClick={confirmOrder}>
                  ยืนยันคำสั่งซื้อ
                </button>
              </div>
            </div>

            <OrderSummaryCard items={summaryItems} totalTickets={totalTickets} totalPrice={totalPrice} />
          </div>
        </>
      )}

      {/* ---------------- Step 4: ชำระเงิน (431:4152) ---------------- */}
      {step === 3 && liveOrder && (
        <>
          {submitted ? (
            <Card>
              <div style={{ textAlign: "center", padding: "1.25rem 0.5rem" }}>
                <Badge tone="info">{liveOrder.status}</Badge>
                <h2 style={{ marginTop: "0.75rem" }}>ยืนยันการส่งหลักฐานเพื่อให้ผู้ดูแลระบบตรวจสอบ</h2>
                <p className="muted" style={{ fontSize: "1.05rem" }}>
                  เลขที่คำสั่งซื้อ: <b style={{ color: "var(--navy-deep)" }}>{liveOrder.orderNumber}</b>
                </p>
                <div className="notice info" style={{ textAlign: "left", maxWidth: 640, margin: "1.25rem auto" }}>
                  ระบบจะส่งอีเมลแจ้งผลการตรวจสอบพร้อมเลขที่ตั๋วเข้างาน ไปยังอีเมลที่คุณระบุไว้<br />
                  นำเลขที่ตั๋วไปตรวจสอบข้อมูลตั๋วและใช้งาน Business Matching ได้<br />
                  กรุณารอรับอีเมลแจ้งผลการตรวจสอบ
                </div>
                <div className="actions-row" style={{ justifyContent: "center" }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => copyText(liveOrder.orderNumber, "order")}
                  >
                    <IconCopy size={16} />
                    {copied === "order" ? "คัดลอกแล้ว ✓" : "คัดลอกเลขคำสั่งซื้อ"}
                  </button>
                  <button type="button" className="btn btn-primary" onClick={onGoLookup}>
                    ตรวจสอบสถานะคำสั่งซื้อ →
                  </button>
                </div>
              </div>
            </Card>
          ) : cancelled ? (
            <Card title="คำสั่งซื้อถูกยกเลิก">
              <Badge tone="err">{ORDER_STATUS.CANCELLED}</Badge>
              <p style={{ marginTop: "0.75rem" }}>
                หมดกำหนดเวลาชำระเงิน ผู้ใช้งานไม่สามารถทำรายการใด ๆ ได้ทั้งสิ้น กรุณาทำรายการสั่งซื้อใหม่
              </p>
              <button type="button" className="btn btn-primary" onClick={() => setScreen("home")}>
                กลับหน้าแรกเพื่อจองใหม่
              </button>
            </Card>
          ) : (
            <>
              <div className="pay-top-bar">
                <div className="pay-order-title">
                  เลขคำสั่งซื้อ <b>#{liveOrder.orderNumber}</b>
                </div>
                <div className={`countdown-pill ${urgent || expired ? "danger" : ""}`} aria-live="polite">
                  <IconClock size={18} />
                  <span>เวลาที่เหลือในการชำระเงิน</span>
                  <span className="countdown-num">{expired ? "00:00" : fmtCountdown(deadlineMs)}</span>
                </div>
              </div>

              <div className="flow-layout">
                <div className="card" style={{ marginBottom: 0 }}>
                  <div className="pay-amount-banner">
                    <span>ยอดที่ต้องชำระ</span>
                    <strong>
                      {liveOrder.totalAmount.toLocaleString("th-TH", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                      <small>บาท</small>
                    </strong>
                  </div>
                  <h3 style={{ marginBottom: "0.25rem" }}>รายละเอียดบัญชีสำหรับการชำระเงิน</h3>
                  <p className="small" style={{ marginBottom: "0.75rem" }}>
                    สามารถเลือกวิธีชำระเงินได้ 2 วิธี เลือกวิธีใดวิธีหนึ่งด้านล่าง: สแกน QR หรือโอนผ่านเลขบัญชี
                  </p>
                  <div className="pay-methods-grid">
                    <div className="pay-method-box">
                      <h4>วิธีที่ 1: QR PAYMENT</h4>
                      <div className="qr-frame">
                        <PromptPayQrSvg />
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => copyText(BANK_ACCOUNT.accountNumber, "qr")}
                      >
                        <IconDownload size={15} />
                        {copied === "qr" ? "บันทึก/คัดลอกข้อมูลแล้ว ✓" : "บันทึก QR (ตัวอย่าง)"}
                      </button>
                    </div>

                    <div className="pay-method-box">
                      <h4>วิธีที่ 2: โอนเงินผ่านเลขบัญชี</h4>
                      <div className="kv-list" style={{ marginBottom: "1rem" }}>
                        <div className="kv-row">
                          <span>ชื่อธนาคาร</span>
                          <b>{BANK_ACCOUNT.bankName}</b>
                        </div>
                        <div className="kv-row">
                          <span>ชื่อบัญชีผู้รับ</span>
                          <b>{BANK_ACCOUNT.accountName}</b>
                        </div>
                      </div>
                      <div className="acct-copy-box">
                        <div>
                          <div className="small">เลขบัญชีผู้รับ</div>
                          <b>{BANK_ACCOUNT.accountNumber}</b>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-navy"
                          onClick={() => copyText(BANK_ACCOUNT.accountNumber, "bank")}
                        >
                          <IconCopy size={14} />
                          {copied === "bank" ? "คัดลอกแล้ว" : "คัดลอก"}
                        </button>
                      </div>
                    </div>
                  </div>
                  <p className="small" style={{ marginTop: "0.9rem", marginBottom: 0 }}>
                    หากทำรายการชำระเงินเกินเวลา คำสั่งซื้อจะถูกยกเลิกทันที · ชำระเสร็จแล้วอัปโหลดสลิปด้านล่าง
                  </p>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <div className="card" style={{ marginBottom: 0 }}>
                    <h3 style={{ marginBottom: "0.65rem" }}>ข้อมูลผู้สั่งซื้อ</h3>
                    <div className="kv-list">
                      <div className="kv-row">
                        <span>วันที่สั่งซื้อ</span>
                        <b>{fmtDateTime(liveOrder.createdAtMs)}</b>
                      </div>
                      <div className="kv-row">
                        <span>ผู้สั่งซื้อ</span>
                        <b>{liveOrder.buyer.firstName} {liveOrder.buyer.lastName}</b>
                      </div>
                      <div className="kv-row">
                        <span>อีเมลรับแจ้งผล</span>
                        <b>{liveOrder.buyer.email}</b>
                      </div>
                      <div className="kv-row">
                        <span>เบอร์โทรศัพท์</span>
                        <b>{liveOrder.buyer.phone}</b>
                      </div>
                    </div>
                  </div>

                  <OrderSummaryCard
                    items={summaryItems}
                    totalTickets={liveOrder.ticketHolders.length}
                    totalPrice={liveOrder.totalAmount}
                  />
                </div>
              </div>

              <Card title="อัปโหลดหลักฐานการชำระเงิน" className="mt-card" subtitle="1 ไฟล์ต่อคำสั่งซื้อ">
                <div
                  className={`dropzone ${dragOver ? "dragover" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    pickFile(e.dataTransfer.files?.[0] ?? null);
                  }}
                >
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                    aria-label="อัปโหลดหลักฐานการชำระเงิน"
                  />
                  <div className="dropzone-icon"><IconUpload size={22} /></div>
                  <div className="dropzone-title">ลากไฟล์มาวาง หรือ คลิกเพื่อเลือกไฟล์</div>
                  <div className="small">รองรับ JPG, PNG, PDF · ขนาดไม่เกิน 5 MB · 1 ไฟล์ต่อคำสั่งซื้อ</div>
                </div>

                {file && (
                  <div className="dropzone-preview">
                    <div style={{ display: "flex", alignItems: "center", gap: "0.8rem" }}>
                      {filePreview ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={filePreview}
                          alt={file.name}
                          style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8, border: "1px solid var(--border)" }}
                        />
                      ) : (
                        <IconFileText size={28} style={{ color: "var(--navy)" }} />
                      )}
                      <div>
                        <b style={{ display: "block" }}>{file.name}</b>
                        <span className="small">{(file.size / 1024).toFixed(0)} KB</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger-outline"
                      onClick={() => setFile(null)}
                    >
                      <IconTrash size={14} />
                      ลบไฟล์
                    </button>
                  </div>
                )}

                {myProofs.length > 0 && (
                  <div className="proof-history">
                    <strong>ประวัติการอัปโหลด ({myProofs.length} ครั้ง)</strong>
                    {myProofs.map((p) => (
                      <div key={p.id} className="proof-item">
                        <IconFileText size={15} />
                        <span>{p.fileName} — {fmtDateTime(p.uploadedAtMs)}</span>
                        {p.reviewResult && (
                          <Badge tone={p.reviewResult === "อนุมัติ" ? "ok" : "err"}>{p.reviewResult}</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <div className="acc-group">
                <button
                  type="button"
                  className="acc-header"
                  style={{ padding: "0.95rem 1.35rem", flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
                  onClick={() => setTicketsExpanded((v) => !v)}
                >
                  <strong style={{ color: "var(--navy-deep)" }}>
                    รายละเอียดตั๋วเข้างาน ({liveOrder.ticketHolders.length} รายการ)
                  </strong>
                  {ticketsExpanded ? <IconChevronUp size={20} /> : <IconChevronDown size={20} />}
                </button>
                {ticketsExpanded && (
                  <div className="acc-body">
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>ชื่อ-นามสกุล</th>
                            <th>Email</th>
                            <th>เบอร์โทร</th>
                            <th>ปีจบ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {liveOrder.ticketHolders.map((h, i) => (
                            <tr key={i}>
                              <td>{i + 1}</td>
                              <td>{h.firstName} {h.lastName}</td>
                              <td>{h.email}</td>
                              <td>{h.phone}</td>
                              <td>{h.graduationYear}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {error && <p className="alert err" role="alert">{error}</p>}

              <div className="actions-row" style={{ justifyContent: "center" }}>
                <button
                  type="button"
                  className="btn btn-link"
                  onClick={() => actions.expireOrderNow(liveOrder.id)}
                >
                  [จำลองหมดเวลา 30 นาที สำหรับทดสอบ]
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setScreen("home")}>
                  ยกเลิก
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={expired || !file}
                  onClick={confirmPayment}
                >
                  ยืนยันการชำระเงิน
                </button>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
