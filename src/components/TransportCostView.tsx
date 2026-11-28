import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileCheck2,
  FileClock,
  FilePlus2,
  Filter,
  Layers,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { DispatchMode, Trip } from '../types/dispatch';
import { TripClassificationInfo } from '../utils/dispatchClassification';

export type CostEditableField =
  | 'pickupPoint'
  | 'dropoffPort'
  | 'scheduleTime'
  | 'fuelNorm'
  | 'fuelExtra'
  | 'tollFee'
  | 'advanceMoney'
  | 'otherCost'
  | 'orderNumber'
  | 'costNote'
  | 'isCostApproved';

interface TransportCostViewProps {
  trips: Trip[];
  classification: Record<string, TripClassificationInfo>;
  onUpdateCostField: (
    tripId: string,
    field: CostEditableField,
    value: string | number | boolean | null
  ) => void;
  onGenerateOrders: (tripIds: string[]) => void;
  onNotify: (message: string, variant?: 'success' | 'warning') => void;
  onExportCostCsv: (visibleTrips: Trip[]) => void;
  onGoToDispatch: () => void;
}

interface CompanyTruckGroup {
  groupIndex: number;
  groupKey: string;
  plateNumber: string;
  trailers: string[];
  driverName: string;
  driverPhone: string;
  vehicleOwner: string;
  mode: DispatchMode;
  trips: Trip[];
}

function getShortOpsName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : '—';
}

function formatPortShort(port: string): string {
  const trimmed = port.trim();
  if (!trimmed) return '';
  return trimmed.replace(/^CẢNG\s+/i, '');
}

function formatCdsShort(cds: string): string {
  return cds.replace(/\/\d{4}\s+/, ' ');
}

function formatNumberDisplay(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '';
  return String(val);
}

function formatThousands(val: number): string {
  return val.toLocaleString('vi-VN');
}

function isCostCompleted(trip: Trip): boolean {
  const hasFuel =
    (trip.fuelNorm !== null && trip.fuelNorm !== undefined) ||
    (trip.fuelExtra !== null && trip.fuelExtra !== undefined);
  const hasAdvance =
    trip.advanceMoney !== null && trip.advanceMoney !== undefined;
  return hasFuel && hasAdvance;
}

function fromInputDate(yyyymmdd: string): string {
  const parts = yyyymmdd.split('-');
  if (parts.length !== 3) return yyyymmdd;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

function shiftInputDate(yyyymmdd: string, deltaDays: number): string {
  const [y, m, d] = yyyymmdd.split('-').map(Number);
  if (!y || !m || !d) return yyyymmdd;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

const MODE_LABEL: Record<Exclude<DispatchMode, 'single'>, string> = {
  merge: "Ghép 20'",
  quay_vong: 'Quay vòng',
  cat_mooc: 'Cắt mooc',
};

const MODE_TINT: Record<Exclude<DispatchMode, 'single'>, string> = {
  merge: 'bg-[#FEF6DC]',
  quay_vong: 'bg-[#EEF2FF]',
  cat_mooc: 'bg-[#E6F7FA]',
};

export const TransportCostView: React.FC<TransportCostViewProps> = ({
  trips,
  classification,
  onUpdateCostField,
  onGenerateOrders,
  onNotify,
  onExportCostCsv,
  onGoToDispatch,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState('2026-11-25');
  const selectedDisplayDate = useMemo(
    () => fromInputDate(selectedDate),
    [selectedDate]
  );

  // Only company fleet (Xe nhà) trips that already have truck + driver assigned from Điều xe
  const dispatchedTrips = useMemo(() => {
    return trips.filter(
      (t) =>
        t.isDispatched &&
        t.fleetType === 'company' &&
        t.plateNumber.trim() !== '' &&
        t.driverName.trim() !== ''
    );
  }, [trips]);

  const dateScopedTrips = useMemo(() => {
    return dispatchedTrips.filter(
      (t) => t.dispatchDate === selectedDisplayDate
    );
  }, [dispatchedTrips, selectedDisplayDate]);

  // KPI totals calculated across selected-day company trips (1 Lệnh & 1 Duyệt per merged pair)
  const kpiStats = useMemo(() => {
    const sorted = [...dateScopedTrips].sort((a, b) => {
      const plateCmp = a.plateNumber
        .trim()
        .toUpperCase()
        .localeCompare(b.plateNumber.trim().toUpperCase(), 'vi');
      if (plateCmp !== 0) return plateCmp;
      return a.id.localeCompare(b.id, 'vi');
    });

    const seenMergeGroups = new Set<string>();
    const secondaryIds = new Set<string>();
    for (const trip of sorted) {
      const mode = classification[trip.id]?.mode ?? 'single';
      if (mode === 'merge' && trip.mergeGroupId) {
        if (seenMergeGroups.has(trip.mergeGroupId)) {
          secondaryIds.add(trip.id);
        } else {
          seenMergeGroups.add(trip.mergeGroupId);
        }
      }
    }

    const totalVehicles = new Set(
      dateScopedTrips.map((t) => t.plateNumber.trim().toUpperCase())
    ).size;
    const totalTrips = dateScopedTrips.length;
    const actionUnits = dateScopedTrips.filter((t) => !secondaryIds.has(t.id));
    const orderedTrips = actionUnits.filter((t) =>
      Boolean((t.orderNumber ?? '').trim())
    ).length;
    const unorderedTrips = actionUnits.length - orderedTrips;
    const approvedTrips = actionUnits.filter((t) =>
      Boolean(t.isCostApproved)
    ).length;
    const unapprovedTrips = actionUnits.length - approvedTrips;

    return {
      totalVehicles,
      totalTrips,
      orderedTrips,
      unorderedTrips,
      approvedTrips,
      unapprovedTrips,
    };
  }, [dateScopedTrips, classification]);

  const filteredTrips = useMemo(() => {
    let list = [...dateScopedTrips];

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) =>
          t.plateNumber.toLowerCase().includes(q) ||
          t.trailerNumber.toLowerCase().includes(q) ||
          t.driverName.toLowerCase().includes(q) ||
          t.containerNumber.toLowerCase().includes(q) ||
          t.billBooking.toLowerCase().includes(q) ||
          t.customer.toLowerCase().includes(q) ||
          t.route.toLowerCase().includes(q) ||
          (t.orderNumber ?? '').toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      const plateCmp = a.plateNumber
        .trim()
        .toUpperCase()
        .localeCompare(b.plateNumber.trim().toUpperCase(), 'vi');
      if (plateCmp !== 0) return plateCmp;
      return a.id.localeCompare(b.id, 'vi');
    });

    return list;
  }, [dateScopedTrips, searchQuery]);

  // Group Xe nhà by truck (dispatchDate + plateNumber) so TT, SỐ XE - MOOC, TÊN LÁI XE span cleanly
  const companyGroups: CompanyTruckGroup[] = useMemo(() => {
    const groupsMap = new Map<string, Trip[]>();

    for (const trip of filteredTrips) {
      const plate = trip.plateNumber.trim().toUpperCase();
      const key = `${trip.dispatchDate}__${plate}`;
      const existing = groupsMap.get(key) ?? [];
      existing.push(trip);
      groupsMap.set(key, existing);
    }

    const result: CompanyTruckGroup[] = [];
    let idx = 1;
    for (const [key, groupTrips] of groupsMap.entries()) {
      const first = groupTrips[0];
      const trailers = Array.from(
        new Set(
          groupTrips
            .map((t) => t.trailerNumber.trim().toUpperCase())
            .filter(Boolean)
        )
      );
      const firstMode = classification[first.id]?.mode ?? 'single';

      result.push({
        groupIndex: idx++,
        groupKey: key,
        plateNumber: first.plateNumber.trim().toUpperCase(),
        trailers,
        driverName: first.driverName,
        driverPhone: first.driverPhone,
        vehicleOwner: first.vehicleOwner,
        mode: firstMode,
        trips: groupTrips,
      });
    }

    return result;
  }, [filteredTrips, classification]);

  // For merged pairs (Ghép 20'), oil & money are only allocated to the first trip
  const { primaryMergeByGroup, secondaryMergedTripIds } = useMemo(() => {
    const primaryMap = new Map<string, Trip>();
    const secondary = new Set<string>();

    for (const group of companyGroups) {
      for (const trip of group.trips) {
        const mode = classification[trip.id]?.mode ?? 'single';
        if (mode === 'merge' && trip.mergeGroupId) {
          if (!primaryMap.has(trip.mergeGroupId)) {
            primaryMap.set(trip.mergeGroupId, trip);
          } else {
            secondary.add(trip.id);
          }
        }
      }
    }

    return { primaryMergeByGroup: primaryMap, secondaryMergedTripIds: secondary };
  }, [companyGroups, classification]);

  const isTripReadyForOrder = (trip: Trip): boolean => {
    if (secondaryMergedTripIds.has(trip.id)) return false;
    if ((trip.orderNumber ?? '').trim()) return false;
    return isCostCompleted(trip);
  };

  const readyForOrderTrips = useMemo(() => {
    return companyGroups
      .flatMap((group) => group.trips)
      .filter((trip) => isTripReadyForOrder(trip));
  }, [companyGroups, secondaryMergedTripIds]);

  const handleClickGenerateOrder = () => {
    if (readyForOrderTrips.length > 0) {
      onGenerateOrders(readyForOrderTrips.map((t) => t.id));
      return;
    }

    const hasMissingCostWithoutOrder = filteredTrips.some(
      (t) =>
        !secondaryMergedTripIds.has(t.id) &&
        !(t.orderNumber ?? '').trim() &&
        !isCostCompleted(t)
    );
    if (hasMissingCostWithoutOrder) {
      onNotify(
        'Vui lòng nhập đầy đủ thông tin dầu và tạm ứng trước khi tạo lệnh.',
        'warning'
      );
    } else {
      onNotify(
        'Các chuyến đã nhập dầu và tạm ứng đều đã có mã lệnh.',
        'warning'
      );
    }
  };

  const companyTotals = useMemo(() => {
    return filteredTrips.reduce(
      (acc, t) => {
        const isSecondary = secondaryMergedTripIds.has(t.id);
        return {
          fuelNorm: acc.fuelNorm + (isSecondary ? 0 : (t.fuelNorm ?? 0)),
          fuelExtra: acc.fuelExtra + (isSecondary ? 0 : (t.fuelExtra ?? 0)),
          tollFee: acc.tollFee + (isSecondary ? 0 : (t.tollFee ?? 0)),
          advanceMoney:
            acc.advanceMoney + (isSecondary ? 0 : (t.advanceMoney ?? 0)),
          otherCost: acc.otherCost + (isSecondary ? 0 : (t.otherCost ?? 0)),
          weight: acc.weight + (t.weight ?? 0),
        };
      },
      {
        fuelNorm: 0,
        fuelExtra: 0,
        tollFee: 0,
        advanceMoney: 0,
        otherCost: 0,
        weight: 0,
      }
    );
  }, [filteredTrips]);

  const handleNumberChange = (
    tripId: string,
    field:
      | 'fuelNorm'
      | 'fuelExtra'
      | 'tollFee'
      | 'advanceMoney'
      | 'otherCost',
    raw: string
  ) => {
    const cleaned = raw.trim();
    if (cleaned === '') {
      onUpdateCostField(tripId, field, null);
      return;
    }
    const num = Number(cleaned);
    if (!Number.isNaN(num) && num >= 0) {
      onUpdateCostField(tripId, field, num);
    }
  };

  const renderMiddleColumns = (trip: Trip) => (
    <>
      {/* LOẠI CONT */}
      <td className="px-2 py-2 border-r border-slate-200/80 text-center font-mono font-semibold text-slate-800 whitespace-nowrap">
        {trip.containerType}
      </td>

      {/* SỐ CONTAINER */}
      <td className="px-2.5 py-2 border-r border-slate-200/80 font-mono font-medium text-slate-800 whitespace-nowrap">
        {trip.containerNumber || '—'}
      </td>

      {/* TÊN CHỦ HÀNG */}
      <td className="px-2.5 py-2 border-r border-slate-200/80 font-semibold text-slate-900 whitespace-nowrap">
        {trip.customer}
      </td>

      {/* HIỆN TRƯỜNG */}
      <td
        title={trip.ops}
        className="px-2 py-2 border-r border-slate-200/80 text-center font-medium text-slate-700 whitespace-nowrap"
      >
        {getShortOpsName(trip.ops)}
      </td>

      {/* CẢNG LẤY */}
      <td className="px-2 py-1.5 border-r border-slate-200/80">
        <input
          type="text"
          value={formatPortShort(trip.pickupPoint)}
          onChange={(e) =>
            onUpdateCostField(trip.id, 'pickupPoint', e.target.value)
          }
          placeholder="Cảng lấy"
          className="w-full px-2.5 py-2 text-[13px] text-slate-800 bg-white/70 hover:bg-white focus:bg-white rounded-md border border-slate-200/70 focus:border-blue-400 focus:outline-none"
        />
      </td>

      {/* ĐÓNG + TRẢ HÀNG */}
      <td className="px-2.5 py-2 border-r border-slate-200/80 font-medium text-slate-800 whitespace-nowrap">
        {trip.route}
      </td>

      {/* CẢNG HẠ */}
      <td className="px-2 py-1.5 border-r border-slate-200/80">
        <input
          type="text"
          value={trip.dropoffPort ?? ''}
          onChange={(e) =>
            onUpdateCostField(trip.id, 'dropoffPort', e.target.value)
          }
          placeholder="Cảng hạ..."
          className="w-full px-2.5 py-2 text-[13px] text-slate-800 bg-white/70 hover:bg-white focus:bg-white rounded-md border border-slate-200/70 focus:border-blue-400 focus:outline-none"
        />
      </td>

      {/* ĐÓNG TRẢ HÀNG (giờ) */}
      <td className="px-2 py-1.5 border-r border-slate-200/80">
        <input
          type="text"
          value={trip.scheduleTime ?? ''}
          onChange={(e) =>
            onUpdateCostField(trip.id, 'scheduleTime', e.target.value)
          }
          placeholder="Giờ..."
          className="w-full px-2.5 py-2 text-[13px] font-mono tabular-nums text-slate-800 bg-white/70 hover:bg-white focus:bg-white rounded-md border border-slate-200/70 focus:border-blue-400 focus:outline-none"
        />
      </td>

      {/* BOOKING / BILL */}
      <td className="px-2.5 py-2 border-r border-slate-200/80 font-mono font-semibold text-rose-700 whitespace-nowrap">
        {trip.billBooking || '—'}
      </td>
    </>
  );

  const renderTrailingColumns = (trip: Trip, isPrimaryRow: boolean) => (
    <>
      {/* LỆNH */}
      <td className="px-2 py-1.5 border-r border-slate-200/80">
        {isPrimaryRow ? (
          <input
            type="text"
            value={trip.orderNumber ?? ''}
            onChange={(e) =>
              onUpdateCostField(trip.id, 'orderNumber', e.target.value)
            }
            placeholder={isTripReadyForOrder(trip) ? 'Chờ tạo lệnh' : 'Số lệnh'}
            aria-label={`Số lệnh ${trip.id}`}
            className="w-full px-3 py-2 text-center text-sm font-mono tabular-nums font-bold text-blue-700 bg-white/85 border border-slate-200 hover:border-slate-300 focus:bg-white focus:border-blue-500 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/20 placeholder:text-slate-300"
          />
        ) : (
          <div
            title="Chuyến ghép chỉ tạo 1 lệnh ở chuyến chính"
            className="text-center text-slate-300 font-mono text-xs"
          >
            —
          </div>
        )}
      </td>

      {/* TRỌNG TẢI HÀNG (KO VỎ) */}
      <td className="px-2 py-2 border-r border-slate-200/80 text-center font-mono tabular-nums font-semibold text-rose-700">
        {trip.weight !== null ? `${trip.weight}T` : ''}
      </td>

      {/* GIỜ CẮT MÁNG */}
      <td className="px-2.5 py-2 border-r border-slate-200/80 text-center font-mono tabular-nums font-semibold text-rose-700 whitespace-nowrap">
        {formatCdsShort(trip.cdsCutoff) || '—'}
      </td>

      {/* GHI CHÚ */}
      <td className="px-2 py-1.5 border-r border-slate-200/80">
        <input
          type="text"
          value={trip.costNote ?? trip.note ?? ''}
          onChange={(e) =>
            onUpdateCostField(trip.id, 'costNote', e.target.value)
          }
          placeholder="Ghi chú..."
          aria-label={`Ghi chú ${trip.id}`}
          className="w-full px-2.5 py-2 text-[13px] text-slate-700 bg-white/70 hover:bg-white focus:bg-white rounded-md border border-slate-200/70 focus:border-blue-400 focus:outline-none"
        />
      </td>

      {/* DUYỆT */}
      <td className="px-2 py-1.5 text-center">
        {isPrimaryRow ? (
          <button
            type="button"
            onClick={() => {
              const nextApproved = !trip.isCostApproved;
              onUpdateCostField(trip.id, 'isCostApproved', nextApproved);
              onNotify(
                nextApproved
                  ? `Đã duyệt chi phí chuyến ${trip.id}.`
                  : `Đã bỏ duyệt chi phí chuyến ${trip.id}.`
              );
            }}
            aria-label={`Duyệt chuyến ${trip.id}`}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
              trip.isCostApproved
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300'
            }`}
          >
            {trip.isCostApproved ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Đã duyệt</span>
              </>
            ) : (
              <span>Duyệt</span>
            )}
          </button>
        ) : (
          <div
            title="Chuyến ghép chỉ duyệt 1 lần ở chuyến chính"
            className="text-center text-slate-300 font-mono text-xs"
          >
            —
          </div>
        )}
      </td>
    </>
  );

  return (
    <div className="space-y-3.5">
      {/* KPI Strip: Tổng xe | Tổng số chuyến | Đã tạo lệnh | Chưa tạo lệnh | Đã duyệt | Chưa duyệt */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border bg-white border-slate-200 min-w-0">
          <div className="w-8 h-8 rounded-full border bg-sky-50 border-sky-100 flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4 text-sky-600" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500 truncate">
              Tổng xe
            </div>
            <div className="text-lg font-bold leading-tight tabular-nums text-sky-700">
              {kpiStats.totalVehicles}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border bg-white border-slate-200 min-w-0">
          <div className="w-8 h-8 rounded-full border bg-blue-50 border-blue-100 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500 truncate">
              Tổng số chuyến
            </div>
            <div className="text-lg font-bold leading-tight tabular-nums text-blue-600">
              {kpiStats.totalTrips}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border bg-white border-slate-200 min-w-0">
          <div className="w-8 h-8 rounded-full border bg-indigo-50 border-indigo-100 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500 truncate">
              Đã tạo lệnh
            </div>
            <div className="text-lg font-bold leading-tight tabular-nums text-indigo-700">
              {kpiStats.orderedTrips}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border bg-white border-slate-200 min-w-0">
          <div className="w-8 h-8 rounded-full border bg-amber-50 border-amber-200 flex items-center justify-center shrink-0">
            <FileClock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500 truncate">
              Chưa tạo lệnh
            </div>
            <div className="text-lg font-bold leading-tight tabular-nums text-amber-700">
              {kpiStats.unorderedTrips}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border bg-white border-slate-200 min-w-0">
          <div className="w-8 h-8 rounded-full border bg-emerald-50 border-emerald-100 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500 truncate">
              Đã duyệt
            </div>
            <div className="text-lg font-bold leading-tight tabular-nums text-emerald-700">
              {kpiStats.approvedTrips}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border bg-white border-slate-200 min-w-0">
          <div className="w-8 h-8 rounded-full border bg-rose-50 border-rose-100 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 text-rose-600" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500 truncate">
              Chưa duyệt
            </div>
            <div className="text-lg font-bold leading-tight tabular-nums text-rose-700">
              {kpiStats.unapprovedTrips}
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar Row matching existing layout */}
      <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm số xe, số mooc, lái xe, booking..."
              className="w-full pl-3 pr-8 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            )}
          </div>

          {/* Daily Date Filter (lấy theo từng ngày) */}
          <div className="flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftInputDate(d, -1))}
              title="Ngày trước"
              aria-label="Ngày trước"
              className="px-2 py-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-50 border-r border-slate-200 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              aria-label="Chọn ngày"
              className="px-2.5 py-1 text-xs font-mono tabular-nums text-slate-700 bg-transparent focus:outline-none cursor-pointer"
            />
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftInputDate(d, 1))}
              title="Ngày sau"
              aria-label="Ngày sau"
              className="px-2 py-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-50 border-l border-slate-200 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
            >
              <Filter className="w-3 h-3" />
              <span>Xóa lọc</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden xl:inline text-[11px] text-slate-500">
            Dầu: lít · Vé / Tạm ứng / Chi khác: nghìn đồng (k)
          </span>
          <button
            type="button"
            onClick={handleClickGenerateOrder}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer shadow-xs ${
              readyForOrderTrips.length > 0
                ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200'
            }`}
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Tạo lệnh</span>
            {readyForOrderTrips.length > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded bg-white/20 text-[11px] font-mono tabular-nums text-white">
                {readyForOrderTrips.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onExportCostCsv(filteredTrips)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Xuất bảng chi phí</span>
          </button>
        </div>
      </div>

      {/* Spreadsheet Table (Xe nhà only) */}
      {companyGroups.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 py-14 px-6 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-800">
            Chưa có chuyến xe nhà nào trong ngày {selectedDisplayDate}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Các chuyến xe nhà sau khi được gán Số xe và Lái xe ở tab Điều xe sẽ
            tự động chuyển sang đây theo từng ngày để nhập định mức dầu và tạm
            ứng.
          </p>
          <div className="flex items-center justify-center gap-2">
            {selectedDate !== '2026-11-25' && (
              <button
                type="button"
                onClick={() => setSelectedDate('2026-11-25')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Về ngày 25/11/2026
              </button>
            )}
            <button
              type="button"
              onClick={onGoToDispatch}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
            >
              Sang tab Điều xe
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs min-w-[3105px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-300 text-[11px] font-bold text-slate-800 uppercase tracking-tight">
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-20 bg-[#F8FAFC] w-10 px-2 py-2 border-r border-slate-200 text-center"
                  >
                    TT
                  </th>
                  <th
                    rowSpan={2}
                    className="sticky left-10 z-20 bg-[#F8FAFC] w-28 px-2.5 py-2 border-r border-slate-200 text-center shadow-[1px_0_0_rgba(203,213,225,0.8)]"
                  >
                    Số xe - Mooc
                  </th>
                  <th
                    rowSpan={2}
                    className="px-3 py-2 border-r border-slate-200 min-w-[145px]"
                  >
                    Tên lái xe
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-2 border-r border-slate-200 text-center w-16"
                  >
                    Loại cont
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2.5 py-2 border-r border-slate-200 min-w-[105px]"
                  >
                    Số container
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2.5 py-2 border-r border-slate-200 min-w-[120px]"
                  >
                    Tên chủ hàng
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-2 border-r border-slate-200 text-center w-20"
                  >
                    Hiện trường
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2.5 py-2 border-r border-slate-200 min-w-[210px]"
                  >
                    Cảng lấy
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2.5 py-2 border-r border-slate-200 min-w-[125px]"
                  >
                    Đóng + trả hàng
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2.5 py-2 border-r border-slate-200 min-w-[200px]"
                  >
                    Cảng hạ
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2.5 py-2 border-r border-slate-200 min-w-[190px]"
                  >
                    Đóng trả hàng
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2.5 py-2 border-r border-slate-200 text-rose-700 min-w-[125px]"
                  >
                    Booking/Bill
                  </th>
                  <th
                    colSpan={3}
                    className="px-2 py-1.5 border-r border-b border-slate-200 text-center bg-slate-100/80"
                  >
                    Dầu
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-2 border-r border-slate-200 text-center min-w-[180px]"
                  >
                    Vé
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-2 border-r border-slate-200 text-center min-w-[200px]"
                  >
                    Tạm ứng
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-2 border-r border-slate-200 text-center min-w-[180px] text-blue-700"
                  >
                    Chi khác
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-2 border-r border-slate-200 text-center min-w-[150px] bg-indigo-50/70 text-indigo-800"
                  >
                    Tổng tiền
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-2 border-r border-slate-200 text-center min-w-[190px] text-blue-700"
                  >
                    Lệnh
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-2 border-r border-slate-200 text-center w-24"
                  >
                    Trọng tải hàng (ko vỏ)
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2.5 py-2 border-r border-slate-200 text-center min-w-[105px]"
                  >
                    Giờ cắt máng
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2.5 py-2 border-r border-slate-200 min-w-[280px]"
                  >
                    Ghi chú
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2.5 py-2 text-center min-w-[130px]"
                  >
                    Duyệt
                  </th>
                </tr>
                <tr className="bg-[#F8FAFC] border-b border-slate-300 text-[10px] font-bold text-rose-700 uppercase">
                  <th className="px-2 py-1 border-r border-slate-200 text-center min-w-[180px] bg-slate-100/60">
                    Định mức
                  </th>
                  <th className="px-2 py-1 border-r border-slate-200 text-center min-w-[180px] bg-slate-100/60">
                    Bổ sung
                  </th>
                  <th className="px-2 py-1 border-r border-slate-200 text-center min-w-[130px] bg-emerald-50/70 text-emerald-800">
                    Tổng dầu
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {/* XE NHÀ */}
                {companyGroups.map((group) => {
                  const isGroupedMode =
                    group.mode !== 'single' && group.trips.length > 1;
                  const groupTint = isGroupedMode
                    ? MODE_TINT[group.mode as Exclude<DispatchMode, 'single'>]
                    : 'bg-white';
                  const stickyGroupBg = isGroupedMode
                    ? group.mode === 'merge'
                      ? 'bg-[#FEF6DC]'
                      : group.mode === 'quay_vong'
                      ? 'bg-[#EEF2FF]'
                      : 'bg-[#E6F7FA]'
                    : 'bg-white';

                  return group.trips.map((trip, rowIdx) => {
                    const isFirstInGroup = rowIdx === 0;
                    const isSecondaryMergedTrip = secondaryMergedTripIds.has(
                      trip.id
                    );
                    const primaryMergedTrip =
                      isSecondaryMergedTrip && trip.mergeGroupId
                        ? primaryMergeByGroup.get(trip.mergeGroupId)
                        : undefined;
                    const needsFuelNorm =
                      !isSecondaryMergedTrip &&
                      (trip.fuelNorm === null || trip.fuelNorm === undefined);
                    const needsAdvance =
                      !isSecondaryMergedTrip &&
                      (trip.advanceMoney === null ||
                        trip.advanceMoney === undefined);
                    const isLastInGroup = rowIdx === group.trips.length - 1;
                    const hasFuelValue =
                      !isSecondaryMergedTrip &&
                      ((trip.fuelNorm !== null && trip.fuelNorm !== undefined) ||
                        (trip.fuelExtra !== null &&
                          trip.fuelExtra !== undefined));
                    const totalFuel =
                      (trip.fuelNorm ?? 0) + (trip.fuelExtra ?? 0);
                    const hasMoneyValue =
                      !isSecondaryMergedTrip &&
                      ((trip.tollFee !== null && trip.tollFee !== undefined) ||
                        (trip.advanceMoney !== null &&
                          trip.advanceMoney !== undefined) ||
                        (trip.otherCost !== null &&
                          trip.otherCost !== undefined));
                    const totalMoney =
                      (trip.tollFee ?? 0) +
                      (trip.advanceMoney ?? 0) +
                      (trip.otherCost ?? 0);

                    return (
                      <tr
                        key={trip.id}
                        className={`${groupTint} hover:bg-slate-50/90 transition-colors ${
                          isLastInGroup ? 'border-b border-slate-300' : ''
                        }`}
                      >
                        {/* TT (merged per truck group) */}
                        {isFirstInGroup && (
                          <td
                            rowSpan={group.trips.length}
                            className={`sticky left-0 z-10 ${stickyGroupBg} px-2 py-2 border-r border-slate-200 text-center font-mono tabular-nums font-bold text-slate-800 align-middle`}
                          >
                            {group.groupIndex}
                          </td>
                        )}

                        {/* SỐ XE - MOOC (merged per truck group) */}
                        {isFirstInGroup && (
                          <td
                            rowSpan={group.trips.length}
                            className={`sticky left-10 z-10 ${stickyGroupBg} px-2.5 py-2 border-r border-slate-200 text-center align-middle shadow-[1px_0_0_rgba(203,213,225,0.6)]`}
                          >
                            <div className="font-mono font-bold text-slate-900 whitespace-nowrap">
                              {group.plateNumber}
                            </div>
                            {group.trailers.length > 0 && (
                              <div className="font-mono text-[11px] font-semibold text-blue-700 leading-tight mt-0.5">
                                {group.trailers.join(', ')}
                              </div>
                            )}
                            {isGroupedMode && (
                              <div className="text-[10px] font-medium text-slate-500 mt-0.5">
                                {
                                  MODE_LABEL[
                                    group.mode as Exclude<DispatchMode, 'single'>
                                  ]
                                }
                              </div>
                            )}
                          </td>
                        )}

                        {/* TÊN LÁI XE (merged per truck group) */}
                        {isFirstInGroup && (
                          <td
                            rowSpan={group.trips.length}
                            className="px-3 py-2 border-r border-slate-200 align-middle"
                          >
                            <div className="font-semibold text-blue-700 whitespace-nowrap">
                              {group.driverName}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 whitespace-nowrap">
                              {group.vehicleOwner || 'Xe nhà'}
                              {group.driverPhone ? ` · ${group.driverPhone}` : ''}
                            </div>
                          </td>
                        )}

                        {renderMiddleColumns(trip)}

                        {/* DẦU: ĐỊNH MỨC */}
                        <td className="px-2 py-1.5 border-r border-slate-200/80">
                          {isSecondaryMergedTrip ? (
                            <div
                              title="Chuyến ghép chỉ cấp dầu và tiền cho 1 chuyến"
                              className="px-2 py-2 text-center text-[11px] font-medium text-slate-400 whitespace-nowrap"
                            >
                              Theo {primaryMergedTrip?.id ?? 'chuyến chính'}
                            </div>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              step="1"
                              value={formatNumberDisplay(trip.fuelNorm)}
                              onChange={(e) =>
                                handleNumberChange(
                                  trip.id,
                                  'fuelNorm',
                                  e.target.value
                                )
                              }
                              placeholder="Nhập"
                              aria-label={`Dầu định mức ${trip.id}`}
                              className={`w-full px-3 py-2 text-center text-sm font-mono tabular-nums font-bold text-rose-700 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                                needsFuelNorm
                                  ? 'bg-amber-50/90 border-amber-300 placeholder:text-amber-600/70 focus:bg-white focus:border-blue-500'
                                  : 'bg-white/85 border-slate-200 hover:border-slate-300 focus:bg-white focus:border-blue-500'
                              }`}
                            />
                          )}
                        </td>

                        {/* DẦU: BỔ SUNG */}
                        <td className="px-2 py-1.5 border-r border-slate-200/80">
                          {isSecondaryMergedTrip ? (
                            <div className="px-2 py-2 text-center text-slate-300 font-mono text-xs">
                              —
                            </div>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              step="1"
                              value={formatNumberDisplay(trip.fuelExtra)}
                              onChange={(e) =>
                                handleNumberChange(
                                  trip.id,
                                  'fuelExtra',
                                  e.target.value
                                )
                              }
                              placeholder="0"
                              aria-label={`Dầu bổ sung ${trip.id}`}
                              className="w-full px-3 py-2 text-center text-sm font-mono tabular-nums font-bold text-rose-700 bg-white/85 border border-slate-200 hover:border-slate-300 focus:bg-white focus:border-blue-500 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/20 placeholder:text-slate-300"
                            />
                          )}
                        </td>

                        {/* DẦU: TỔNG DẦU */}
                        <td className="px-2 py-1.5 border-r border-slate-200/80 bg-emerald-50/30 text-center">
                          {isSecondaryMergedTrip ? (
                            <div className="px-2 py-2 text-center text-slate-300 font-mono text-xs">
                              —
                            </div>
                          ) : (
                            <div
                              aria-label={`Tổng dầu ${trip.id}`}
                              className="px-2.5 py-2 text-sm font-mono tabular-nums font-bold text-emerald-800"
                            >
                              {hasFuelValue ? formatThousands(totalFuel) : '—'}
                            </div>
                          )}
                        </td>

                        {/* VÉ */}
                        <td className="px-2 py-1.5 border-r border-slate-200/80">
                          {isSecondaryMergedTrip ? (
                            <div className="px-2 py-2 text-center text-slate-300 font-mono text-xs">
                              —
                            </div>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              step="1"
                              value={formatNumberDisplay(trip.tollFee)}
                              onChange={(e) =>
                                handleNumberChange(
                                  trip.id,
                                  'tollFee',
                                  e.target.value
                                )
                              }
                              placeholder="0"
                              aria-label={`Vé ${trip.id}`}
                              className="w-full px-3 py-2 text-center text-sm font-mono tabular-nums font-bold text-rose-700 bg-white/85 border border-slate-200 hover:border-slate-300 focus:bg-white focus:border-blue-500 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/20 placeholder:text-slate-300"
                            />
                          )}
                        </td>

                        {/* TẠM ỨNG */}
                        <td className="px-2 py-1.5 border-r border-slate-200/80">
                          {isSecondaryMergedTrip ? (
                            <div className="px-2 py-2 text-center text-slate-300 font-mono text-xs">
                              —
                            </div>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              step="10"
                              value={formatNumberDisplay(trip.advanceMoney)}
                              onChange={(e) =>
                                handleNumberChange(
                                  trip.id,
                                  'advanceMoney',
                                  e.target.value
                                )
                              }
                              placeholder="Nhập"
                              aria-label={`Tạm ứng ${trip.id}`}
                              className={`w-full px-3 py-2 text-center text-sm font-mono tabular-nums font-bold text-rose-700 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                                needsAdvance
                                  ? 'bg-amber-50/90 border-amber-300 placeholder:text-amber-600/70 focus:bg-white focus:border-blue-500'
                                  : 'bg-white/85 border-slate-200 hover:border-slate-300 focus:bg-white focus:border-blue-500'
                              }`}
                            />
                          )}
                        </td>

                        {/* CHI KHÁC */}
                        <td className="px-2 py-1.5 border-r border-slate-200/80">
                          {isSecondaryMergedTrip ? (
                            <div className="px-2 py-2 text-center text-slate-300 font-mono text-xs">
                              —
                            </div>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              step="10"
                              value={formatNumberDisplay(trip.otherCost)}
                              onChange={(e) =>
                                handleNumberChange(
                                  trip.id,
                                  'otherCost',
                                  e.target.value
                                )
                              }
                              placeholder="0"
                              aria-label={`Chi khác ${trip.id}`}
                              className="w-full px-3 py-2 text-center text-sm font-mono tabular-nums font-bold text-rose-700 bg-white/85 border border-slate-200 hover:border-slate-300 focus:bg-white focus:border-blue-500 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/20 placeholder:text-slate-300"
                            />
                          )}
                        </td>

                        {/* TỔNG TIỀN */}
                        <td className="px-2 py-1.5 border-r border-slate-200/80 bg-indigo-50/30 text-center">
                          {isSecondaryMergedTrip ? (
                            <div className="px-2 py-2 text-center text-slate-300 font-mono text-xs">
                              —
                            </div>
                          ) : (
                            <div
                              aria-label={`Tổng tiền ${trip.id}`}
                              className="px-2.5 py-2 text-sm font-mono tabular-nums font-bold text-indigo-800"
                            >
                              {hasMoneyValue ? formatThousands(totalMoney) : '—'}
                            </div>
                          )}
                        </td>

                        {renderTrailingColumns(trip, !isSecondaryMergedTrip)}
                      </tr>
                    );
                  });
                })}
              </tbody>

              <tfoot>
                <tr className="bg-[#F8FAFC] border-t border-slate-300 text-xs font-bold text-slate-900">
                  <td
                    colSpan={12}
                    className="px-3 py-2.5 border-r border-slate-200 text-left"
                  >
                    Tổng cộng ({filteredTrips.length} chuyến ·{' '}
                    {companyGroups.length} xe)
                  </td>
                  <td className="px-2 py-2.5 border-r border-slate-200 text-center font-mono tabular-nums text-rose-700">
                    {formatThousands(companyTotals.fuelNorm)}
                  </td>
                  <td className="px-2 py-2.5 border-r border-slate-200 text-center font-mono tabular-nums text-rose-700">
                    {formatThousands(companyTotals.fuelExtra)}
                  </td>
                  <td className="px-2 py-2.5 border-r border-slate-200 text-center font-mono tabular-nums text-emerald-800 bg-emerald-50/40">
                    {formatThousands(
                      companyTotals.fuelNorm + companyTotals.fuelExtra
                    )}
                  </td>
                  <td className="px-2 py-2.5 border-r border-slate-200 text-center font-mono tabular-nums text-rose-700">
                    {formatThousands(companyTotals.tollFee)}
                  </td>
                  <td className="px-2 py-2.5 border-r border-slate-200 text-center font-mono tabular-nums text-rose-700">
                    {formatThousands(companyTotals.advanceMoney)}
                  </td>
                  <td className="px-2 py-2.5 border-r border-slate-200 text-center font-mono tabular-nums text-rose-700">
                    {formatThousands(companyTotals.otherCost)}
                  </td>
                  <td className="px-2 py-2.5 border-r border-slate-200 text-center font-mono tabular-nums text-indigo-800 bg-indigo-50/40">
                    {formatThousands(
                      companyTotals.tollFee +
                        companyTotals.advanceMoney +
                        companyTotals.otherCost
                    )}
                  </td>
                  <td className="px-2 py-2.5 border-r border-slate-200" />
                  <td className="px-2 py-2.5 border-r border-slate-200 text-center font-mono tabular-nums text-slate-900">
                    {companyTotals.weight}T
                  </td>
                  <td colSpan={2} className="px-2 py-2.5 border-r border-slate-200" />
                  <td className="px-2 py-2.5 text-center font-mono tabular-nums text-emerald-700">
                    {
                      filteredTrips.filter(
                        (t) =>
                          !secondaryMergedTripIds.has(t.id) &&
                          Boolean(t.isCostApproved)
                      ).length
                    }
                    /
                    {
                      filteredTrips.filter(
                        (t) => !secondaryMergedTripIds.has(t.id)
                      ).length
                    }
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
