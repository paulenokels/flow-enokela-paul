import { ObjectType, Field, Int, Float } from '@nestjs/graphql';

@ObjectType()
export class InvoiceModel {
  @Field(() => Int)
  id: number;

  @Field(() => Int)
  tenantId: number;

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

  @Field()
  status: string;

  @Field({ nullable: true })
  deletedAt?: Date;
}
