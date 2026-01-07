import {
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsString,
  Length,
} from 'class-validator';
export class ImportBankTransactionDto {
  @IsOptional()
  @IsString()
  externalId: string;

  @IsNotEmpty()
  @IsNumber()
  amount: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @IsOptional()
  @IsString()
  description?: string;
}
