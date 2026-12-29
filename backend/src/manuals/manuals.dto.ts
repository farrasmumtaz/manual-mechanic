import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';

export const MAX_PAGES = 600;

export class ManualPageDto {
  @IsInt() @Min(1) @Max(5000) page!: number;
  @IsString() @MaxLength(20000) text!: string;
}

export class UploadManualDto {
  @IsString() @Length(3, 160) title!: string;
  @IsString() @Length(2, 80) manufacturer!: string;
  @IsString() @Length(2, 80) model!: string;
  @IsOptional() @IsString() @MaxLength(80) series?: string;
  @IsOptional() @IsString() @MaxLength(80) document_number?: string;
  @IsOptional() @IsString() @MaxLength(40) revision?: string;
  @IsOptional() @IsString() @MaxLength(80) pump_id?: string;
  @IsString() @Length(1, 200) file_name!: string;
  @Matches(/^[0-9a-f]{64}$/) source_sha256!: string;
  @IsInt() @Min(1) @Max(5000) page_count!: number;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAX_PAGES) @ValidateNested({ each: true }) @Type(() => ManualPageDto) pages!: ManualPageDto[];
}

export class ReviewPageDto {
  @IsBoolean() show!: boolean;
}
