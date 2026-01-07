import { ObjectType, Field, Int } from '@nestjs/graphql';

@ObjectType()
export class TenantModel {
  @Field(() => Int)
  id: number;

  @Field()
  name: string;
}
