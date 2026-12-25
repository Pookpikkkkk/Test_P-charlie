"use client";

import type { ReactNode } from "react";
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

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "ok" | "warn" | "err" | "info" | "brand" | "navy";
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

/**
 * สลับเปิด/ปิด (ใช้แทนปุ่มเปิดใช้งาน/ปิดใช้งาน)
 * ON = สีสถานะเปิด (เขียว) · OFF = สีเทา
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
  if (status === ORDER_STATUS.CANCELLED || status === ORDER_STATUS.PAYMENT_REJECTED) return "err";
  if (status === ORDER_STATUS.AWAITING_PAYMENT) return "warn";
  if (status === ORDER_STATUS.PAYMENT_REVIEW || status === MATCH_STATUS.PENDING) return "info";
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

export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="card-head">
          <h2 style={{ marginBottom: 0 }}>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="ปิดหน้าต่าง">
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
  className = "",
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`field ${className}`}>
      <span>
        {label} {required && <b className="req">*</b>}
      </span>
      {children}
      {hint && <span className="small" style={{ fontWeight: 400 }}>{hint}</span>}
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
