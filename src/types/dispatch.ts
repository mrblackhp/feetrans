export type ContainerType = "20' DC" | "20' RF" | "20' OT" | "40' HC" | "40' DC";

export type FleetType = 'company' | 'hired';

export type DispatchMode = 'merge' | 'quay_vong' | 'cat_mooc' | 'single';

export type KpiFilterType =
  | 'all'
  | 'dispatched'
  | 'undispatched'
  | 'company'
  | 'hired'
  | 'merged'
  | 'quay_vong'
  | 'cat_mooc';

export type SubTabId =
  | 'shipments'
  | 'dispatch'
  | 'freight'
  | 'cost'
  | 'vehicle_cost';

export interface Trip {
  id: string;
  jobCode: string;
  vehicleOwner: string;
  fleetType: FleetType;
  plateNumber: string;
  trailerNumber: string;
  driverName: string;
  driverPhone: string;
  note: string;
  noteHighlight?: boolean;
  containerType: ContainerType;
  containerNumber: string;
  billBooking: string;
  customer: string;
  ops: string;
  route: string;
  pickupPoint: string;
  weight: number | null;
  cdsCutoff: string;
  dispatchDate: string;
  isDispatched: boolean;
  hasWarning?: boolean;
  mergeGroupId?: string | null;
  mergePartnerId?: string | null;
  // Transport Cost & Fuel Allowance fields ("Chi phí vận chuyển")
  dropoffPort?: string;
  scheduleTime?: string;
  fuelNorm?: number | null;
  fuelExtra?: number | null;
  tollFee?: number | null;
  advanceMoney?: number | null;
  otherCost?: number | null;
  hiredFreight?: number | null;
  orderNumber?: string;
  costNote?: string;
  isCostApproved?: boolean;
}

export interface VehiclePreset {
  plateNumber: string;
  trailerNumber: string;
  vehicleOwner: string;
  fleetType: FleetType;
  driverName: string;
  driverPhone: string;
}

export interface MergeDispatchPayload {
  container1Id: string;
  container2Id: string;
  vehicleOwner: string;
  plateNumber: string;
  trailerNumber: string;
  driverName: string;
  driverPhone: string;
}
