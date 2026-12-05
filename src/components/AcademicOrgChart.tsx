import React, { useMemo, useState } from 'react';
import { Pencil, User } from 'lucide-react';
import type { PortalUnit, UnitMember } from '../types';
import {
  buildAcademicOrgChart,
  chunkStaffRows,
  type AcademicOrgNode,
} from '../lib/academicOrgChart';

interface AcademicOrgChartProps {
  academicUnit?: PortalUnit | null;
  schoolLogoUrl?: string;
  resolveMediaUrl: (url?: string) => string;
  variant: 'sidebar' | 'full';
  editableHint?: boolean;
  onSelectMember: (member: UnitMember, node: AcademicOrgNode) => void;
}

interface OrgAvatarProps {
  node: AcademicOrgNode;
  src: string;
  sizeClass: string;
  ringClass: string;
}

const OrgAvatar: React.FC<OrgAvatarProps> = ({
  node,
  src,
  sizeClass,
  ringClass,
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className={`relative block shrink-0 overflow-hidden rounded-full bg-[#e8f2fc] ${sizeClass} ${ringClass}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={node.fullName}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover object-center ${
            node.isCroppedBoardPhoto ? 'scale-[1.12]' : 'scale-[1.16]'
          }`}
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-[#5c89b8]">
          <User className="h-1/2 w-1/2" />
        </span>
      )}
    </span>
  );
};

interface RowBranchConnectorProps {
  count: number;
  compact?: boolean;
  connectTopCenter?: boolean;
}

/**
 * Draws clean vertical + horizontal org-chart connector lines and circular blue
 * node dots aligned mathematically to 1, 2, or 3 equal-width cards below.
 */
const RowBranchConnector: React.FC<RowBranchConnectorProps> = ({
  count,
  compact = false,
  connectTopCenter = true,
}) => {
  const hClass = compact ? 'h-5' : 'h-7';
  const stemH = compact ? 'h-2' : 'h-3';
  const barTop = compact ? 'top-2' : 'top-3';
  const dropH = compact ? 'h-2.5' : 'h-3.5';
  const dotSize = compact ? 'h-2 w-2' : 'h-2 w-2';

  if (count <= 1) {
    return (
      <div aria-hidden="true" className={`relative mx-auto w-full ${hClass}`}>
        <div className="absolute top-0 bottom-1 left-1/2 w-[2px] -translate-x-1/2 bg-[#4a8fc7]" />
        <span
          className={`absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full bg-[#3b82c4] ${dotSize}`}
        />
      </div>
    );
  }

  if (count === 2) {
    return (
      <div aria-hidden="true" className={`relative mx-auto w-full ${hClass}`}>
        {connectTopCenter && (
          <div
            className={`absolute top-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#4a8fc7] ${stemH}`}
          />
        )}
        <div
          className={`absolute right-[25%] left-[25%] h-[2px] bg-[#4a8fc7] ${barTop}`}
        />
        <div
          className={`absolute left-[25%] w-[2px] -translate-x-1/2 bg-[#4a8fc7] ${barTop} ${dropH}`}
        />
        <div
          className={`absolute right-[25%] w-[2px] translate-x-1/2 bg-[#4a8fc7] ${barTop} ${dropH}`}
        />
        <span
          className={`absolute bottom-0 left-[25%] -translate-x-1/2 rounded-full bg-[#3b82c4] ${dotSize}`}
        />
        <span
          className={`absolute right-[25%] bottom-0 translate-x-1/2 rounded-full bg-[#3b82c4] ${dotSize}`}
        />
      </div>
    );
  }

  // 3 equal columns: 16.6667%, 50%, 83.3333%
  return (
    <div aria-hidden="true" className={`relative mx-auto w-full ${hClass}`}>
      {connectTopCenter && (
        <div
          className={`absolute top-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#4a8fc7] ${stemH}`}
        />
      )}
      <div
        className={`absolute right-[16.6667%] left-[16.6667%] h-[2px] bg-[#4a8fc7] ${barTop}`}
      />
      <div
        className={`absolute left-[16.6667%] w-[2px] -translate-x-1/2 bg-[#4a8fc7] ${barTop} ${dropH}`}
      />
      <div
        className={`absolute left-1/2 w-[2px] -translate-x-1/2 bg-[#4a8fc7] ${barTop} ${dropH}`}
      />
      <div
        className={`absolute right-[16.6667%] w-[2px] translate-x-1/2 bg-[#4a8fc7] ${barTop} ${dropH}`}
      />
      <span
        className={`absolute bottom-0 left-[16.6667%] -translate-x-1/2 rounded-full bg-[#3b82c4] ${dotSize}`}
      />
      <span
        className={`absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full bg-[#3b82c4] ${dotSize}`}
      />
      <span
        className={`absolute right-[16.6667%] bottom-0 translate-x-1/2 rounded-full bg-[#3b82c4] ${dotSize}`}
      />
    </div>
  );
};

export const AcademicOrgChart: React.FC<AcademicOrgChartProps> = ({
  academicUnit,
  schoolLogoUrl,
  resolveMediaUrl,
  variant,
  editableHint = false,
  onSelectMember,
}) => {
  const chart = useMemo(
    () => buildAcademicOrgChart(academicUnit),
    [academicUnit]
  );

  const staffRows = useMemo(
    () => chunkStaffRows(chart.staff, variant),
    [chart.staff, variant]
  );

  const crestSrc =
    resolveMediaUrl(schoolLogoUrl) ||
    resolveMediaUrl(academicUnit?.iconImageUrl) ||
    '/school-logo.png';

  const getNodePhotoSrc = (node: AcademicOrgNode) => {
    if (!node.photoUrl) return '';
    if (node.photoUrl.startsWith('/assets/')) return node.photoUrl;
    return resolveMediaUrl(node.photoUrl) || node.photoUrl;
  };

  if (chart.totalMembers === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#bdd9f6] bg-[#f4f9ff] px-4 py-8 text-center text-[13px] text-[#475569]">
        ยังไม่มีบุคลากรในผังโครงสร้างกลุ่มบริหารงานวิชาการ
      </div>
    );
  }

  if (variant === 'sidebar') {
    return (
      <div
        data-testid="academic-org-chart-sidebar"
        className="relative overflow-hidden bg-gradient-to-b from-[#e4f2ff] via-[#f2f8ff] to-[#ffffff] px-3 pt-3.5 pb-3 xl:px-4 xl:pt-4 xl:pb-3.5"
      >
        {/* Subtle top-left wave accent echoing the physical school board */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -left-10 h-32 w-32 rounded-full bg-gradient-to-br from-[#0284c7]/20 via-[#38bdf8]/15 to-transparent"
        />

        {/* Mini Board Title Strip */}
        <div className="relative z-10 mb-3.5 flex items-center justify-between gap-2">
          <div className="rounded-full border border-[#b9daf8] bg-gradient-to-r from-[#cfe9ff] via-[#e4f3ff] to-[#f4faff] px-3.5 py-1.5 shadow-[0_1px_2px_rgba(0,88,224,0.08)]">
            <p className="text-[12px] leading-tight font-bold text-[#0f294a] xl:text-[13.5px]">
              โครงสร้าง{chart.titleTh}
            </p>
            <p className="text-[10px] leading-tight font-medium tracking-wide text-[#0369a1] xl:text-[11px]">
              {chart.titleEn}
            </p>
          </div>
          {crestSrc && (
            <img
              src={crestSrc}
              alt="ตราสัญลักษณ์โรงเรียน"
              referrerPolicy="no-referrer"
              className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.18)] xl:h-11 xl:w-11"
            />
          )}
        </div>

        {/* Vertical Leadership Spine */}
        {chart.leadership.length > 0 && (
          <div className="relative z-10">
            {chart.leadership.map((leader, idx) => {
              const isLastLeader = idx === chart.leadership.length - 1;
              return (
                <div key={leader.id} className="relative flex items-center">
                  {idx > 0 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 left-[25px] h-1/2 w-[2px] -translate-x-1/2 bg-[#5a9ad4] xl:left-[29px]"
                    />
                  )}
                  {!isLastLeader && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-0 left-[25px] h-1/2 w-[2px] -translate-x-1/2 bg-[#5a9ad4] xl:left-[29px]"
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectMember(leader.memberRecord, leader)}
                    aria-label={`${leader.fullName} ${leader.roleTitle || ''}`}
                    className="group relative flex w-full cursor-pointer items-center gap-2.5 py-1.5 text-left transition-transform hover:translate-x-0.5 xl:gap-3"
                  >
                    <OrgAvatar
                      node={leader}
                      src={getNodePhotoSrc(leader)}
                      sizeClass="h-[50px] w-[50px] xl:h-[58px] xl:w-[58px]"
                      ringClass="ring-[2.5px] ring-[#7cb8ec] border-2 border-white shadow-xs group-hover:ring-[#0058e0]"
                    />
                    <span className="min-w-0 flex-1 rounded-full border border-[#cde2f7] bg-white/95 px-3.5 py-2 shadow-[0_1px_3px_rgba(15,41,74,0.06)] transition-colors group-hover:border-[#0058e0]/50 group-hover:bg-[#eff6ff] xl:px-4">
                      <span className="block truncate text-[13px] leading-snug font-bold text-[#111827] group-hover:text-[#0058e0] xl:text-[14.5px]">
                        {leader.fullName}
                      </span>
                      <span className="block truncate text-[11.5px] leading-tight font-medium text-[#2b5d8c] xl:text-[12.5px]">
                        {leader.roleTitle}
                      </span>
                      {leader.tasks.length > 0 && (
                        <span className="mt-0.5 inline-block rounded bg-[#e6f2ff] px-1.5 py-0.2 text-[10px] font-semibold text-[#0058e0]">
                          {leader.tasks.length} งาน
                        </span>
                      )}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Connector from Leadership Spine into Staff Branches */}
        {chart.leadership.length > 0 && staffRows.length > 0 && (
          <div aria-hidden="true" className="relative mx-auto h-4 w-full">
            <div className="absolute top-0 left-[25px] h-2.5 w-[2px] -translate-x-1/2 bg-[#5a9ad4] xl:left-[29px]" />
            <div className="absolute top-2.5 right-1/2 left-[25px] h-[2px] bg-[#5a9ad4] xl:left-[29px]" />
            <div className="absolute top-2.5 left-1/2 h-2 w-[2px] -translate-x-1/2 bg-[#5a9ad4]" />
          </div>
        )}

        {/* Dynamic Staff Rows (2 per row in sidebar; 1 centered if odd last row) */}
        {staffRows.map((row, rowIdx) => (
          <div key={rowIdx} className="relative z-10">
            {(chart.leadership.length > 0 || rowIdx > 0) && (
              <RowBranchConnector
                count={row.length}
                compact
                connectTopCenter
              />
            )}

            <div
              className={`mt-1 grid gap-2 xl:gap-2.5 ${
                row.length === 1 ? 'mx-auto max-w-[220px] grid-cols-1' : 'grid-cols-2'
              }`}
            >
              {row.map((staff) => (
                <button
                  key={staff.id}
                  type="button"
                  onClick={() => onSelectMember(staff.memberRecord, staff)}
                  aria-label={`${staff.fullName} ดูรายละเอียดงานที่รับผิดชอบ`}
                  className="group flex cursor-pointer flex-col items-center rounded-xl border border-[#d4e5f7] bg-white/95 p-2.5 text-left shadow-[0_1px_2px_rgba(15,41,74,0.05)] transition-all hover:-translate-y-0.5 hover:border-[#0058e0]/60 hover:bg-[#f4f9ff] xl:p-3"
                >
                  <OrgAvatar
                    node={staff}
                    src={getNodePhotoSrc(staff)}
                    sizeClass="h-14 w-14 xl:h-16 xl:w-16"
                    ringClass="ring-2 ring-[#8ec3f0] border-2 border-white shadow-xs group-hover:ring-[#0058e0]"
                  />
                  <span className="mt-2 w-full rounded-full bg-[#eef6ff] px-2 py-1 text-center text-[11px] leading-[1.25] font-bold text-[#0f294a] group-hover:bg-[#dbeafe] group-hover:text-[#0058e0] xl:text-[12.5px] 2xl:text-[13px]">
                    {staff.fullName}
                  </span>
                  {staff.duties.length > 0 && (
                    <ul className="mt-2 w-full space-y-1 text-[10.5px] leading-[1.35] text-[#334155] xl:text-[11.5px] 2xl:text-[12px]">
                      {staff.duties.map((duty, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-[#0f294a] xl:mt-[6px] xl:h-1.5 xl:w-1.5" />
                          <span className="break-words">{duty}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {staff.tasks.length > 0 && (
                    <span className="mt-2 inline-block rounded bg-[#e6f2ff] px-2 py-0.5 text-[10.5px] font-semibold text-[#0058e0]">
                      ดูงาน ({staff.tasks.length})
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // FULL BOARD VARIANT — Faithful digital edition of the school's physical Academic Department board
  return (
    <div
      data-testid="academic-org-chart-full"
      className="relative overflow-hidden rounded-2xl border border-[#bdd9f6] bg-gradient-to-br from-[#d7ecff] via-[#eef7ff] to-[#f8fbff] px-4 py-4 shadow-inner sm:px-7 sm:py-5"
    >
      {/* Decorative institutional blue wave curves */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-gradient-to-br from-[#0284c7]/35 via-[#38bdf8]/20 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-24 h-64 w-64 rounded-full bg-gradient-to-bl from-[#0369a1]/20 via-[#7dd3fc]/15 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-60 w-60 rounded-full bg-gradient-to-tr from-[#0284c7]/25 to-transparent"
      />

      {/* Top Board Header Row: Emblem Pill (Left) + School Crest (Right) */}
      <div className="relative z-10 mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="rounded-full border-4 border-white/80 bg-gradient-to-b from-[#cde8ff] via-[#86c5f4] to-[#5aa7e2] px-5 py-1.5 shadow-[0_4px_14px_rgba(3,105,161,0.18)]">
          <h4 className="text-[18px] leading-tight font-extrabold tracking-tight text-[#0c2340] sm:text-[21px]">
            {chart.titleTh}
          </h4>
          <p className="text-center text-[11.5px] font-semibold tracking-wider text-white drop-shadow-[0_1px_1px_rgba(12,35,64,0.45)] sm:text-[12.5px]">
            {chart.titleEn}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {editableHint && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#93c5fd] bg-white/90 px-3 py-1 text-[12px] font-semibold text-[#0058e0] shadow-2xs">
              <Pencil className="h-3.5 w-3.5" />
              <span>คลิกที่รายชื่อในผังเพื่อแก้ไข</span>
            </span>
          )}
          {crestSrc && (
            <img
              src={crestSrc}
              alt="ตราโรงเรียนวรคุณอุปถัมภ์"
              referrerPolicy="no-referrer"
              className="h-14 w-14 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)] sm:h-16 sm:w-16"
            />
          )}
        </div>
      </div>

      {/* Centered Leadership Spine */}
      {chart.leadership.length > 0 && (
        <div className="relative z-10 mx-auto max-w-2xl">
          {chart.leadership.map((leader, idx) => {
            const isLastLeader = idx === chart.leadership.length - 1;
            return (
              <div
                key={leader.id}
                className="relative flex flex-col items-center sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center"
              >
                <div className="hidden sm:block" />

                <div className="relative flex flex-col items-center py-1.5">
                  {idx > 0 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 left-1/2 h-3 w-[2px] -translate-x-1/2 bg-[#4a8fc7]"
                    />
                  )}
                  {!isLastLeader && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-0 left-1/2 h-3 w-[2px] -translate-x-1/2 bg-[#4a8fc7]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectMember(leader.memberRecord, leader)}
                    aria-label={`${leader.fullName} ${leader.roleTitle || ''}`}
                    className="group relative z-10 cursor-pointer rounded-full transition-transform hover:scale-105"
                  >
                    <OrgAvatar
                      node={leader}
                      src={getNodePhotoSrc(leader)}
                      sizeClass="h-[68px] w-[68px] sm:h-[74px] sm:w-[74px]"
                      ringClass="ring-[3.5px] ring-[#9ec9f0] border-[3px] border-white shadow-md group-hover:ring-[#0058e0]"
                    />
                  </button>
                </div>

                <div className="mb-1.5 flex justify-center sm:mb-0 sm:justify-start sm:pl-3.5">
                  <button
                    type="button"
                    onClick={() => onSelectMember(leader.memberRecord, leader)}
                    className="group relative cursor-pointer rounded-full border border-[#d6e7f8] bg-white/90 px-4 py-1.5 text-center shadow-[0_2px_8px_rgba(15,41,74,0.08)] backdrop-blur-[2px] transition-all hover:border-[#0058e0]/60 hover:bg-white sm:text-left"
                  >
                    <span className="flex items-center justify-center gap-1.5 text-[14.5px] leading-snug font-bold text-[#111827] group-hover:text-[#0058e0] sm:justify-start sm:text-[15.5px]">
                      <span>{leader.fullName}</span>
                      {editableHint && (
                        <Pencil className="h-3.5 w-3.5 text-[#94a3b8] opacity-70 transition-opacity group-hover:text-[#0058e0] group-hover:opacity-100" />
                      )}
                    </span>
                    <span className="block text-[12px] font-medium text-[#334155]">
                      {leader.roleTitle}
                    </span>
                    {editableHint && !leader.isPersisted && (
                      <span className="mt-0.5 inline-block rounded-full bg-[#fef3c7] px-2 py-0.2 text-[10px] font-semibold text-[#92400e]">
                        ต้นแบบ · คลิกเพื่อบันทึก/แก้ไข
                      </span>
                    )}
                    {!editableHint && leader.tasks.length > 0 && (
                      <span className="mt-0.5 inline-block rounded-full bg-[#e6f2ff] px-2 py-0.5 text-[10.5px] font-semibold text-[#0058e0]">
                        งานรับผิดชอบ ({leader.tasks.length})
                      </span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dynamic Staff Rows (supports 1, 2, 3, 4, 5, 6+ members seamlessly) */}
      {staffRows.map((row, rowIdx) => {
        const containerWidthClass =
          row.length === 3 ? 'max-w-5xl' : 'max-w-3xl';
        const gridColsClass =
          row.length === 1
            ? 'mx-auto max-w-md grid-cols-1'
            : row.length === 2
              ? 'grid-cols-1 sm:grid-cols-2 sm:gap-6'
              : 'grid-cols-1 sm:grid-cols-3 sm:gap-5';

        return (
          <div key={rowIdx} className={`relative z-10 mx-auto ${containerWidthClass}`}>
            {(chart.leadership.length > 0 || rowIdx > 0) && (
              <div className="hidden sm:block">
                <RowBranchConnector count={row.length} connectTopCenter />
              </div>
            )}

            <div className={`mt-2 grid gap-3 sm:mt-1 ${gridColsClass}`}>
              {row.map((staff) => (
                <button
                  key={staff.id}
                  type="button"
                  onClick={() => onSelectMember(staff.memberRecord, staff)}
                  className="group flex cursor-pointer flex-col items-center rounded-2xl border border-white/80 bg-white/75 px-4 py-3 text-left shadow-[0_2px_10px_rgba(15,41,74,0.06)] backdrop-blur-[2px] transition-all hover:-translate-y-0.5 hover:border-[#0058e0]/60 hover:bg-white"
                >
                  <OrgAvatar
                    node={staff}
                    src={getNodePhotoSrc(staff)}
                    sizeClass="h-[68px] w-[68px] sm:h-[74px] sm:w-[74px]"
                    ringClass="ring-[3.5px] ring-[#9ec9f0] border-[3px] border-white shadow-md group-hover:ring-[#0058e0]"
                  />
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#d6e7f8] bg-white px-4 py-0.5 text-center text-[14px] font-bold text-[#111827] shadow-2xs group-hover:text-[#0058e0]">
                    <span>{staff.fullName}</span>
                    {editableHint && (
                      <Pencil className="h-3 w-3 text-[#94a3b8] group-hover:text-[#0058e0]" />
                    )}
                  </span>
                  {editableHint && !staff.isPersisted && (
                    <span className="mt-1 inline-block rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-semibold text-[#92400e]">
                      ต้นแบบ · คลิกเพื่อบันทึก/แก้ไข
                    </span>
                  )}
                  {staff.duties.length > 0 && (
                    <ul className="mt-2 w-full max-w-[260px] space-y-0.5 text-[12.5px] leading-snug text-[#1f2937]">
                      {staff.duties.map((duty, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#111827]" />
                          <span>{duty}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {!editableHint && staff.tasks.length > 0 && (
                    <span className="mt-2 inline-block rounded-full bg-[#e6f2ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#0058e0]">
                      คลิกดูเอกสารและงาน ({staff.tasks.length})
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};
