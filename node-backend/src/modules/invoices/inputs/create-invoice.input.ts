import { InputType, Field, Int, Float } from '@nestjs/graphql';

@InputType()
export class CreateInvoiceInput {
  @Field(() => Int, { nullable: true })
  vendorId?: number;

  @Field({ nullable: true })
  invoiceNumber?: string;

  @Field(() => Float)
  amount: number;

  @Field({ nullable: true })
  currency?: string;

  @Field({ nullable: true })
  invoiceDate?: Date;

  @Field({ nullable: true })
  description?: string;

  @Field({ nullable: true })
  status?: string;
}
