import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AssetTypeDto,
  AssetVerificationMethodDto,
  ProgramVisibilityDto,
} from '@sentinel/contracts';
import {
  ASSET_TYPES,
  ASSET_VERIFICATION_METHODS,
  PROGRAM_VISIBILITIES,
} from '@sentinel/domain';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateProgramDraftDto {
  @ApiProperty({ example: 'Acme Web Vulnerability Disclosure' })
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'acme-web-vdp' })
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(63)
  slug!: string;

  @ApiPropertyOptional({ example: 'Authorized security research for Acme web properties.' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  summary?: string;

  @ApiPropertyOptional({ enum: PROGRAM_VISIBILITIES, example: 'PRIVATE' })
  @IsOptional()
  @IsIn(PROGRAM_VISIBILITIES)
  visibility?: ProgramVisibilityDto;
}

export class UpdateProgramDraftDto {
  @ApiPropertyOptional({ example: 'Acme Updated VDP' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ example: 'Updated program summary.' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  summary?: string;

  @ApiPropertyOptional({ enum: PROGRAM_VISIBILITIES, example: 'PUBLIC' })
  @IsOptional()
  @IsIn(PROGRAM_VISIBILITIES)
  visibility?: ProgramVisibilityDto;
}

export class AddProgramAssetDto {
  @ApiProperty({ enum: ASSET_TYPES, example: 'DOMAIN' })
  @IsIn(ASSET_TYPES)
  assetType!: AssetTypeDto;

  @ApiProperty({ example: 'app.acme.example.com' })
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(253)
  identifier!: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  inScope?: boolean;

  @ApiPropertyOptional({ example: 'Customer web application.' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class StartAssetVerificationDto {
  @ApiProperty({ enum: ASSET_VERIFICATION_METHODS, example: 'DNS_TXT' })
  @IsIn(ASSET_VERIFICATION_METHODS)
  method!: AssetVerificationMethodDto;

  @ApiPropertyOptional({
    example: 'Uploaded App Store ownership evidence for manual review.',
  })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  proofNote?: string;
}

export class CreateProgramVersionDto {
  @ApiProperty({ example: 'Verified production web and API targets only.' })
  @Transform(trimString)
  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  scopeSummary!: string;

  @ApiProperty({ example: 'No DoS, social engineering, phishing, or third-party systems.' })
  @Transform(trimString)
  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  exclusions!: string;

  @ApiProperty({ example: 'Use dedicated test accounts and stop once impact is demonstrated.' })
  @Transform(trimString)
  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  rules!: string;

  @ApiProperty({
    example: 'Good-faith security research following this scope is authorized by the organization.',
  })
  @Transform(trimString)
  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  safeHarborText!: string;

  @ApiProperty({
    example: 'Rewards tracked in USD equivalents for valid unique findings; no fund custody.',
  })
  @Transform(trimString)
  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  rewardPolicy!: string;
}
