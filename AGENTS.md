# กฎกลางสำหรับ AI Agent — โปรเจกต์ P'Charlie (Propotype)

ไฟล์นี้เป็นกฎบังคับสำหรับ AI agent ทุกค่าย (OpenCode, Claude Code, Codex, Gemini / Antigravity, Cursor ฯลฯ) ต้องอ่านและปฏิบัติตามทุกครั้งก่อนเริ่มทำงานในโปรเจกต์ P'Charlie นี้

> หมายเหตุสำหรับการเรียก Skill ผ่าน tool ของแต่ละค่าย: `/grill-me` คือ skill id `grill-me` (ตัวสกิลนี้จะเรียกต่อไปยัง `grilling` — ถ้าเรียกผ่าน Skill tool โดยตรงและไม่พบ `grill-me` ให้เรียก `grilling` แทนได้), `/caveman` คือ skill id `caveman`, `/ponytail` คือ skill id `ponytail`

## 1. เมื่อมีการพิมพ์ส่งคำถาม / มอบหมายงาน (ก่อนเริ่มการทำงาน)

- *Skill ที่ต้องใช้:* /grill-me , /caveman, /ponytail เพื่อซักถามและทำความเข้าใจรายละเอียดทั้งหมดก่อนเริ่มงาน
- *ข้อกำหนดบังคับ:*
  - ไม่เข้าใจให้ถามจนกว่าจะเข้าใจ ไม่มีการเดาเอง ถ้าเข้าใจแล้วให้ยืนยันแผนแล้วค่อยเริ่มการทำงาน
  - เมื่อถามครบแล้วให้ทำแพลนการทำงานแบบละเอียด
  - ห้ามลงมือแก้ไขก่อนได้รับอนุญาต

## 2. เมื่อตกลงแผนแล้ว / ก่อนที่จะลงมือแก้ไขโค้ด

- *Skill ที่ต้องใช้:* /grill-me, /ponytail, /caveman
- *ข้อกำหนดบังคับ:*
  - ค้นหาและเลือกใช้ skill ที่เกี่ยวข้องกับงานที่จะทำจาก skill ที่มีอยู่ในระบบก่อน หากไม่มีให้แนะนำหรือค้นหาเพิ่มเติมจาก marketplace เพื่อนำมาใช้
  - หากต้องการแก้อะไร ให้อธิบายข้อดี ข้อเสีย และผลกระทบต่อไฟล์อื่นๆ ก่อนเสมอ
  - เมื่อมีการแก้ไขโค้ด ต้องมีการทดสอบระบบด้วยทุกครั้ง
  - ทุกครั้งที่มีการเพิ่มหรือแก้ไขโค้ด ต้องเขียน comment เป็นภาษาไทย (ใช้ศัพท์เทคนิคภาษาอังกฤษได้) อธิบายจุดประสงค์และ logic สำคัญของทุกฟังก์ชันหรือบล็อกที่เพิ่ม/แก้ไข ให้อ่านเข้าใจง่ายและไม่รกจนเกินไป (กฎนี้มีผลเหนือกว่าแนวทางของ skill อื่นที่ให้ละเว้น comment)
  - ไม่เข้าใจให้ถามจนกว่าจะเข้าใจ ไม่มีการเดาเอง ถ้าเข้าใจแล้วให้ยืนยันแผนแล้วค่อยเริ่มการทำงาน
  - เมื่อถามครบแล้วให้ทำแพลนการทำงานแบบละเอียด
  - ห้ามลงมือแก้ไขก่อนได้รับอนุญาต

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
