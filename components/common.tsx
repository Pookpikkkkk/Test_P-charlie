"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconX } from "@/components/icons";
import { MATCH_STATUS, ORDER_STATUS } from "@/lib/schema";

export function Card({
  children,
  title,
  subtitle,
  right,
  className = "",
}: {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || right) && (
        <div className="card-head">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p className="muted" style={{ marginBottom: 0 }}>{subtitle}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

type BadgeTone = "neutral" | "ok" | "warn" | "err" | "info" | "brand" | "navy";

/** สถานะตาม Design System 2.3: สี + ข้อความ + ไอคอน (ผูกกับข้อความสถานะ ไม่ใช่ tone ที่ caller ส่งมา) */
const STATUS_META: Record<string, { tone: Exclude<BadgeTone, "brand" | "navy">; icon: string }> = {
  ชำระเงินสำเร็จ: { tone: "ok", icon: "✓" },
  จับคู่สำเร็จ: { tone: "ok", icon: "✓" },
  เปิดขาย: { tone: "ok", icon: "✓" },
  เปิดใช้งาน: { tone: "ok", icon: "✓" },
  พบข้อมูลตั๋ว: { tone: "ok", icon: "✓" },
  พบข้อมูลตั๋วของคุณ: { tone: "ok", icon: "✓" },
  พบข้อมูลตั๋วเข้างาน: { tone: "ok", icon: "✓" },
  กรอกแล้ว: { tone: "ok", icon: "✓" },
  กรอกเสร็จสิ้น: { tone: "ok", icon: "✓" },
  กรอกข้อมูลเสร็จสิ้น: { tone: "ok", icon: "✓" },
  ครบแล้ว: { tone: "ok", icon: "✓" },
  อนุมัติ: { tone: "ok", icon: "✓" },
  รอการชำระเงิน: { tone: "warn", icon: "◷" },
  รอชำระเงิน: { tone: "warn", icon: "◷" },
  รอจับคู่: { tone: "warn", icon: "◷" },
  กำลังกรอก: { tone: "warn", icon: "◷" },
  ตรวจสอบการชำระเงิน: { tone: "info", icon: "◉" },
  รอตรวจสอบการชำระเงิน: { tone: "info", icon: "◉" },
  รอตรวจสอบหลักฐาน: { tone: "info", icon: "◉" },
  ตรวจสอบการชำระเงินไม่ผ่าน: { tone: "err", icon: "✕" },
  ชำระเงินไม่ผ่าน: { tone: "err", icon: "✕" },
  ไม่พบข้อมูลตั๋ว: { tone: "err", icon: "✕" },
  ไม่พบข้อมูลตั๋วของคุณ: { tone: "err", icon: "✕" },
  ไม่พบข้อมูลตั๋วเข้างาน: { tone: "err", icon: "✕" },
  ปฏิเสธ: { tone: "err", icon: "✕" },
  ยกเลิกคำสั่งซื้อ: { tone: "neutral", icon: "—" },
  ปิดการขาย: { tone: "neutral", icon: "—" },
  ปิดใช้งาน: { tone: "neutral", icon: "—" },
  ยังไม่ได้กรอกข้อมูล: { tone: "neutral", icon: "—" },
  ยังไม่เคยกรอกข้อมูล: { tone: "neutral", icon: "—" },
  ยังไม่ได้กรอก: { tone: "neutral", icon: "—" },
  ยังไม่กรอก: { tone: "neutral", icon: "—" },
};

const LEADING_STATUS_GLYPH = /^[✓✕◷◉—]\s*/u;

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: BadgeTone;
}) {
  const rawText = typeof children === "string" ? children.trim() : "";
  const cleanText = rawText.replace(LEADING_STATUS_GLYPH, "");
  const meta = STATUS_META[cleanText] ?? STATUS_META[rawText];

  if (meta) {
    return (
      <span className={`badge badge-${meta.tone}`}>
        <span aria-hidden="true">{meta.icon}</span>
        {" "}
        <span>{cleanText || rawText}</span>
      </span>
    );
  }
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

/**
 * สลับเปิด/ปิด (ใช้แทนปุ่มเปิดใช้งาน/ปิดใช้งาน)
 * ON = น้ำเงิน (--primary) · OFF = สีเทา
 */
export function Toggle({
  checked,
  onChange,
  label,
  text,
  disabled = false,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  text?: string;
  disabled?: boolean;
}) {
  return (
    <span className="toggle">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        className={`toggle-track${checked ? " on" : ""}`}
        onClick={onChange}
      >
        <span className="toggle-knob" />
      </button>
      {text && <span className="toggle-text">{text}</span>}
    </span>
  );
}

export function statusTone(status: string): "ok" | "warn" | "err" | "info" | "neutral" {
  if (status === ORDER_STATUS.PAYMENT_APPROVED || status === MATCH_STATUS.MATCHED) return "ok";
  if (status === ORDER_STATUS.PAYMENT_REJECTED) return "err";
  if (status === ORDER_STATUS.CANCELLED) return "neutral";
  if (status === ORDER_STATUS.AWAITING_PAYMENT || status === MATCH_STATUS.PENDING) return "warn";
  if (status === ORDER_STATUS.PAYMENT_REVIEW) return "info";
  return "neutral";
}

export function Stepper({
  steps,
  current,
  startNumber = 1,
}: {
  steps: string[];
  current: number;
  startNumber?: number;
}) {
  return (
    <div className="stepper-wrap">
      <div className="stepper">
        {steps.map((label, i) => {
          const state = i < current ? "done" : i === current ? "active" : "future";
          return (
            <div className={`step-item ${state}`} key={label}>
              <div className={`step-circle ${state}`}>{startNumber + i}</div>
              <span className={`step-label ${state}`}>{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => {
      closeRef.current?.focus();
    }, 0);

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusables.length === 0) {
        e.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement;
      if (e.shiftKey && (current === first || !dialogRef.current.contains(current))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (current === last || !dialogRef.current.contains(current))) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, []);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <div className="card-head">
          <h2 style={{ marginBottom: 0 }}>{title}</h2>
          <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="ปิดหน้าต่าง">
            <IconX size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Field({
  label,
  required,
  hint,
  error,
  errorId,
  className = "",
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  errorId?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`field ${className}`}>
      <span>
        {label} {required && <b className="req">*</b>}
      </span>
      {children}
      {error ? (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      ) : (
        hint && <span className="small" style={{ fontWeight: 400 }}>{hint}</span>
      )}
    </label>
  );
}

/** การ์ดสรุปคำสั่งซื้อด้านขวา (VAT 7% รวมในราคา) ตาม Figma 427:791 / 427:2350 / 431:4152 */
export function OrderSummaryCard({
  items,
  totalTickets,
  totalPrice,
}: {
  items: Array<{ id: string; name: string; quantity: number; unitPrice: number }>;
  totalTickets: number;
  totalPrice: number;
}) {
  const preVat = totalPrice / 1.07;
  const vat = totalPrice - preVat;
  const fmtDec = (n: number) =>
    n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <aside className="summary-card">
      <div className="summary-card-head">
        <h3>สรุปคำสั่งซื้อ</h3>
        <span className="small">{totalTickets} รายการ</span>
      </div>
      <div className="summary-card-body">
        <div className="summary-row-head">
          <span>Ticket</span>
          <span>รวม</span>
        </div>
        {items.map((item) => (
          <div className="summary-item" key={item.id}>
            <div>
              {item.name} Ticket <small>· {item.quantity} × {item.unitPrice.toLocaleString("th-TH")}฿</small>
            </div>
            <b>{(item.quantity * item.unitPrice).toLocaleString("th-TH")}</b>
          </div>
        ))}
        <div className="divider" style={{ margin: "0.75rem 0" }} />
        <div className="summary-vat">
          <span>ราคาก่อนภาษีมูลค่าเพิ่ม</span>
          <span>{fmtDec(preVat)}</span>
        </div>
        <div className="summary-vat">
          <span>ภาษีมูลค่าเพิ่ม (VAT) 7%</span>
          <span>{fmtDec(vat)}</span>
        </div>
      </div>
      <div className="summary-total-bar">
        <span>ราคารวมทั้งสิ้น</span>
        <b>{totalPrice.toLocaleString("th-TH")}</b>
      </div>
    </aside>
  );
}
