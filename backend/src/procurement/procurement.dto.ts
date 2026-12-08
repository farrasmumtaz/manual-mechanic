import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateVerificationDto {
  @IsOptional() @IsString() @MaxLength(64)
  case_id?: string;

  @IsString() @MinLength(1) @MaxLength(64)
  pump_id!: string;

  @IsString() @MinLength(1) @MaxLength(80)
  component_id!: string;

  @IsIn(['confirmed_part', 'needs_investigation', 'rejected_false_alarm'])
  status!: 'confirmed_part' | 'needs_investigation' | 'rejected_false_alarm';

  @IsOptional() @IsIn(['waspada', 'kritis'])
  severity_override?: 'waspada' | 'kritis';

  @IsString() @MinLength(3) @MaxLength(1500)
  findings!: string;

  @IsOptional() @IsString() @MaxLength(64)
  confirmed_spare_part_id?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50)
  required_qty?: number;

  @IsOptional() @IsString() @MaxLength(500)
  uncertainty_reason?: string;
}

export class ReserveStockDto {
  @IsString() @MinLength(1) @MaxLength(64)
  part_id!: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(50)
  qty!: number;

  @IsOptional() @IsString() @MaxLength(64)
  case_id?: string;

  @IsOptional() @IsString() @MaxLength(64)
  work_order_id?: string;
}

export class CompareProcurementDto {
  @IsString() @MinLength(1) @MaxLength(64)
  spare_part_id!: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(50)
  required_qty!: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(1000000000)
  downtime_cost_per_hour_idr?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(24)
  operating_hours_per_day?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(240)
  technician_wait_hours?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(240)
  installation_hours?: number;

  @IsOptional() @IsString() @MaxLength(200)
  assumption_label?: string;

  @IsOptional() @IsBoolean()
  include_expired?: boolean;
}

export class DraftPurchaseOrderDto {
  @IsOptional() @IsString() @MaxLength(64)
  case_id?: string;

  @IsOptional() @IsString() @MaxLength(64)
  work_order_id?: string;

  @IsString() @MinLength(1) @MaxLength(64)
  pump_id!: string;

  @IsString() @MinLength(1) @MaxLength(80)
  component_id!: string;

  @IsString() @MinLength(1) @MaxLength(64)
  verification_id!: string;

  @IsString() @MinLength(1) @MaxLength(64)
  offer_id!: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(50)
  qty!: number;

  @IsString() @MinLength(3) @MaxLength(1000)
  recommendation_reason!: string;

  @IsOptional() @IsString() @MaxLength(128)
  idempotency_key?: string;
}

export class UpdatePurchaseOrderDraftDto {
  @IsOptional() @IsString() @MaxLength(64)
  offer_id?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50)
  qty?: number;

  @IsOptional() @IsString() @MinLength(3) @MaxLength(1000)
  recommendation_reason?: string;
}

export class DecidePurchaseOrderDto {
  @IsOptional() @IsString() @MaxLength(500)
  note?: string;
}

export class DispatchPurchaseOrderDto {
  @IsOptional() @IsString() @MaxLength(128)
  idempotency_key?: string;
}

export class GoodsReceiptDto {
  @IsString() @MinLength(1) @MaxLength(64)
  po_line_id!: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(50)
  qty_received!: number;

  @IsString() @MinLength(4) @MaxLength(128)
  idempotency_key!: string;

  @IsOptional() @IsString() @MaxLength(500)
  notes?: string;
}

export class StartDemoSessionDto {
  @IsIn(['normal_procurement', 'stock_sufficient', 'invalid_sensor', 'ambiguous_part', 'offer_expired', 'telegram_failure'])
  scenario!: 'normal_procurement' | 'stock_sufficient' | 'invalid_sensor' | 'ambiguous_part' | 'offer_expired' | 'telegram_failure';
}

export class SwitchDemoRoleDto {
  @IsIn(['teknisi', 'supervisor', 'procurement'])
  role!: 'teknisi' | 'supervisor' | 'procurement';
}
