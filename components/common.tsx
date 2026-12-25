"use client";

import type { ReactNode } from "react";
import { ORDER_STATUS, MATCH_STATUS } from "@/lib/schema";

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
            {subtitle && <p className="muted">{subtitle}</p>}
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
  tone?: "neutral" | "ok" | "warn" | "err" | "info";
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

/**
 * สลับเปิด/ปิด (ใช้แทนปุ่มเปิดใช้งาน/ปิดใช้งาน)
 * ON = สีสถานะเปิด (เขียว) ตามตารางสีสถานะ · OFF = สีเทา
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
  /** ใช้เป็น aria-label อธิบายสิ่งที่กำลังควบคุม */
  label: string;
  /** ข้อความบอกสถานะปัจจุบันที่แสดงข้าง ๆ */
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

export function Stepper({ steps, current, startNumber = 1 }: { steps: string[]; current: number; startNumber?: number }) {
  return (
    <div className="stepper">
      {steps.map((label, i) => {
        const state = i < current ? "done" : i === current ? "active" : "future";
        return (
          <div className="step-item" key={label}>
            <div className={`step-circle ${state}`}>{startNumber + i}</div>
            <span className={`step-label ${state}`}>{label}</span>
            {i < steps.length - 1 && <div className={`step-line ${i < current ? "done" : ""}`} />}
          </div>
        );
      })}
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
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="card-head">
          <h2>{title}</h2>
          <button className="btn btn-ghost" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label} {required && <b className="req">*</b>}</span>
      {children}
    </label>
  );
}
