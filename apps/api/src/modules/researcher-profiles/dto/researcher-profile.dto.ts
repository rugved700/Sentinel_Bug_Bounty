import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

const trimOptionalString = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
};

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class UpsertResearcherProfileDto {
  @ApiProperty({ example: 'alice_sec' })
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(40)
  handle!: string;

  @ApiProperty({ example: 'Alice Researcher' })
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  displayName!: string;

  @ApiPropertyOptional({ example: 'Independent web and API security researcher.' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  bio?: string;

  @ApiPropertyOptional({ example: 'https://alice.example.com', nullable: true })
  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(255)
  websiteUrl?: string | null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @ApiPropertyOptional({ example: 'Alice Example', nullable: true })
  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(120)
  legalName?: string | null;

  @ApiPropertyOptional({ example: 'IN', nullable: true })
  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(2)
  countryCode?: string | null;

  @ApiPropertyOptional({ example: 'payouts@example.com', nullable: true })
  @IsOptional()
  @Transform(trimOptionalString)
  @IsEmail()
  @MaxLength(320)
  payoutContactEmail?: string | null;

  @ApiPropertyOptional({ example: 'Synthetic demo tax residence note', nullable: true })
  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(255)
  taxResidenceNote?: string | null;
}
