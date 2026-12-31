import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MEMBERSHIP_STATUS_VALUES, ORG_ROLE_VALUES } from './org-validation.constants';
import type { MembershipStatusDto, OrgRoleDto } from '@sentinel/contracts';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateOrganizationDto {
  @ApiProperty({ example: 'Acme Security' })
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'acme-security' })
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(63)
  slug!: string;

  @ApiProperty({ example: 'acme.example.com' })
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(253)
  domain!: string;
}

export class UpdateOrganizationDto {
  @ApiPropertyOptional({ example: 'Acme Security Ltd' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ example: 'security.acme.example.com' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(253)
  domain?: string;
}

export class AddOrganizationMemberDto {
  @ApiProperty({ example: 'analyst@example.com' })
  @Transform(trimString)
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @ApiProperty({ enum: ORG_ROLE_VALUES, example: 'triage_analyst' })
  @IsIn(ORG_ROLE_VALUES)
  role!: OrgRoleDto;
}

export class UpdateOrganizationMemberDto {
  @ApiPropertyOptional({ enum: ORG_ROLE_VALUES, example: 'program_manager' })
  @IsOptional()
  @IsIn(ORG_ROLE_VALUES)
  role?: OrgRoleDto;

  @ApiPropertyOptional({ enum: MEMBERSHIP_STATUS_VALUES, example: 'REVOKED' })
  @IsOptional()
  @IsIn(MEMBERSHIP_STATUS_VALUES)
  status?: MembershipStatusDto;
}

export class SubmitOrganizationVerificationDto {
  @ApiProperty({ example: 'security@acme.example.com' })
  @Transform(trimString)
  @IsEmail()
  @MaxLength(320)
  verificationContactEmail!: string;

  @ApiProperty({
    example: 'Contact confirmed via security@acme.example.com and DNS ownership record ready.',
  })
  @Transform(trimString)
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  verificationProofNote!: string;
}
