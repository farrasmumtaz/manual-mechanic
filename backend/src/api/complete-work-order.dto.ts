import { IsBoolean, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength, Matches } from 'class-validator';

export class CompleteWorkOrderDto {
  @IsString() @MinLength(1) @MaxLength(2000) @Matches(/\S/) root_cause!: string;
  @IsString() @MinLength(1) @MaxLength(2000) @Matches(/\S/) action!: string;
  @IsOptional() @IsNumber() @Min(0) @Max(100000) duration_min?: number;
  @IsOptional() @IsString() @MaxLength(200) part_used?: string;
  /** false: the part listed on the work order was not installed, so stock stays. Omitted: it was, as before. */
  @IsOptional() @IsBoolean() part_installed?: boolean;
  @IsOptional() @IsString() @MaxLength(1000) post_check_result?: string;
  @IsOptional() @IsBoolean() verified_for_rag?: boolean;
}
