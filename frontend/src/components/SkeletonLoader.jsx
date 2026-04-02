import React from 'react';

/* ============================================================
   SKELETON LOADER COMPONENTS
   Zoho-style shimmer placeholders for loading states
   ============================================================ */

/** Single line skeleton text */
export const SkeletonText = ({ width = 'w-full', height = 'h-4' }) => (
  <div className={`skeleton ${width} ${height}`} />
);

/** Skeleton for a stat card (matches Zoho stat-card layout) */
export const SkeletonStatCard = () => (
  <div className="stat-card border-l-slate-200 flex items-center justify-between">
    <div className="space-y-2 flex-1">
      <SkeletonText width="w-24" height="h-3" />
      <SkeletonText width="w-16" height="h-8" />
      <SkeletonText width="w-28" height="h-3" />
    </div>
    <div className="skeleton w-12 h-12 rounded-full" />
  </div>
);

/** Skeleton for a course card */
export const SkeletonCourseCard = () => (
  <div className="card p-0 overflow-hidden">
    <div className="skeleton h-36 rounded-none rounded-t-xl" />
    <div className="p-4 space-y-2">
      <SkeletonText width="w-3/4" height="h-4" />
      <SkeletonText width="w-1/2" height="h-3" />
      <SkeletonText width="w-full" height="h-3" />
      <div className="flex justify-between pt-2">
        <SkeletonText width="w-16" height="h-6" />
        <SkeletonText width="w-16" height="h-6" />
      </div>
    </div>
  </div>
);

/** Skeleton for a table row */
const SkeletonRow = ({ cols }) => (
  <tr>
    {Array.from({ length: cols }).map((_, i) => (
      <td key={i} className="px-4 py-4">
        <SkeletonText width={i === 0 ? 'w-32' : 'w-20'} height="h-4" />
      </td>
    ))}
  </tr>
);

/** Skeleton for a full table */
export const SkeletonTable = ({ rows = 5, cols = 5 }) => (
  <div className="card p-0 overflow-hidden">
    <table className="w-full">
      <thead>
        <tr>
          {Array.from({ length: cols }).map((_, i) => (
            <th key={i} className="px-4 py-3 bg-slate-50 dark:bg-slate-800/40">
              <SkeletonText width="w-20" height="h-3" />
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
        {Array.from({ length: rows }).map((_, i) => (
          <SkeletonRow key={i} cols={cols} />
        ))}
      </tbody>
    </table>
  </div>
);

/** Skeleton for a batch / user card */
export const SkeletonCard = () => (
  <div className="card space-y-3">
    <div className="flex justify-between">
      <SkeletonText width="w-24" height="h-5" />
      <SkeletonText width="w-16" height="h-5" />
    </div>
    <SkeletonText width="w-full" height="h-4" />
    <SkeletonText width="w-2/3" height="h-4" />
    <div className="flex gap-3 pt-2">
      <SkeletonText width="w-20" height="h-8" />
      <SkeletonText width="w-20" height="h-8" />
    </div>
  </div>
);

/** Skeleton for a user table row (with avatar) */
export const SkeletonUserRow = () => (
  <tr>
    <td className="px-4 py-4">
      <div className="flex items-center gap-3">
        <div className="skeleton w-9 h-9 rounded-full" />
        <div className="space-y-1">
          <SkeletonText width="w-28" height="h-4" />
          <SkeletonText width="w-40" height="h-3" />
        </div>
      </div>
    </td>
    {[...Array(4)].map((_, i) => (
      <td key={i} className="px-4 py-4">
        <SkeletonText width="w-20" height="h-4" />
      </td>
    ))}
  </tr>
);

/** Loading spinner for buttons */
export const ButtonSpinner = () => (
  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
);

/** Full-page loading state */
export const PageLoader = () => (
  <div className="flex flex-col items-center justify-center h-64 gap-4">
    <div className="w-10 h-10 border-4 border-[#1877F2] border-t-transparent rounded-full animate-spin" />
    <p className="text-[#6B7280] text-sm font-medium">Loading...</p>
  </div>
);

export default { SkeletonText, SkeletonStatCard, SkeletonCourseCard, SkeletonTable, SkeletonCard, SkeletonUserRow, ButtonSpinner, PageLoader };
