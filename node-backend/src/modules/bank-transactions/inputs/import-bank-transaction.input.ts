import { InputType, Field, Float } from '@nestjs/graphql';

@InputType()
export class ImportBankTransactionInput {
  @Field({ nullable: true })
  externalId?: string;

  @Field({ nullable: true })
  postedAt?: Date;

  @Field(() => Float)
  amount: number;

  @Field({ nullable: true })
  currency?: string;

  @Field({ nullable: true })
  description?: string;
}
