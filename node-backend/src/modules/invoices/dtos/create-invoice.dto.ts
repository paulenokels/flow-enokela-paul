import {
  IsNumber,
  IsOptional,
  IsString,
  Length,
  IsDateString,
} from 'class-validator';

export class CreateInvoiceDto {
  @IsOptional()
  @IsNumber()
  vendorId?: number;

  @IsOptional()
  @IsString()
  invoiceNumber?: string;

  @IsNumber()
  amount: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @IsDateString()
  @IsOptional()
  invoiceDate?: Date;

  @IsOptional()
  @IsString()
  description?: string;
}
