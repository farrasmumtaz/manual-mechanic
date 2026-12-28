import { Transform, Type } from 'class-transformer';
import { DANGER_NOW, DANGER_NOW_REQUIRED, type DangerNow } from '../agent/danger';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Length, Max, MaxLength, Min, ValidateNested } from 'class-validator';
const trim = ({ value }: { value: unknown }): unknown => typeof value === 'string' ? value.trim() : value;
export class PumpRequestDto { @Transform(trim) @IsString() @Length(1, 80) pump_id!: string; }
export class ObservationIntakeDto {
  @Transform(trim) @IsString() @Length(3, 4000) symptoms!: string;
  @IsOptional() @Transform(trim) @IsString() @Length(1, 120) component_id?: string;
  @IsOptional() @IsIn(['rendah', 'sedang', 'tinggi']) severity?: 'rendah' | 'sedang' | 'tinggi';
  @IsOptional() @Transform(trim) @IsString() @MaxLength(500) operating_condition?: string;
}
export class DiagnoseDto extends PumpRequestDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(4000) complaint = '';
  @IsOptional() @IsBoolean() use_llm = false;
  @IsOptional() @IsIn(['auto', 'sensor_based', 'observation_based']) investigation_mode?: 'auto' | 'sensor_based' | 'observation_based';
  @IsOptional() @ValidateNested() @Type(() => ObservationIntakeDto) observation?: ObservationIntakeDto;
  @IsIn(DANGER_NOW, { message: DANGER_NOW_REQUIRED }) danger_now!: DangerNow;
}
export class ReviewRequestDto extends PumpRequestDto { @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) question = ''; }
export class AnswerDto { @Transform(trim) @IsString() @Length(1, 4000) text!: string; }
/** Versi penilaian yang tampil di layar supervisor. Tanpa versi, kondisinya hanya diperiksa ulang dan tidak ada yang dijalankan. */
export class ApproveDto {
  @IsOptional() @IsInt() @Min(1) version?: number;
  /** Wajib bila versinya disertakan; diperiksa di controller. */
  @IsOptional() @IsIn(DANGER_NOW, { message: DANGER_NOW_REQUIRED }) danger_now?: DangerNow;
}
export class RejectDto { @Transform(trim) @IsString() @MaxLength(2000) note = ''; }
export class AutoDto { @IsBoolean() enabled!: boolean; }
export class FaultDto extends PumpRequestDto {
  @IsIn(['pump', 'valve', 'cooler', 'accumulator']) fault!: string;
  @IsNumber() @Min(0) @Max(1) rate = 0.07;
  @IsNumber() @Min(0) @Max(1) severity = 0;
}
export class DropoutDto extends PumpRequestDto {
  @IsOptional() @IsIn(['PS1', 'PS2', 'PS3', 'PS4', 'PS5', 'PS6', 'EPS1', 'FS1', 'FS2', 'TS1', 'TS2', 'TS3', 'TS4', 'VS1', 'CE', 'CP', 'SE']) sensor: string | null = null;
}
