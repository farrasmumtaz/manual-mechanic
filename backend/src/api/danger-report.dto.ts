import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { DANGER_KINDS, type DangerKind } from '../agent/danger';

/** Selain jenis bahaya semuanya opsional, supaya pelapor tidak tertahan karena belum tahu nomor unitnya. */
export class DangerReportDto {
  @IsIn([...DANGER_KINDS, 'tidak_yakin']) kind!: DangerKind | 'tidak_yakin';
  @IsOptional() @IsString() @MaxLength(80) pump_id?: string | null;
  @IsOptional() @IsString() @MaxLength(200) location?: string;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}
