import {
  Injectable,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { eq } from 'drizzle-orm';
import * as dbClient from 'src/db/db.client';
import {
  IDEMPOTENCY_STATUS,
  idempotencyKeys,
} from 'src/db/schemas/idempotency.schema';
import { InjectDb } from 'src/db/db.provider';

@Injectable()
export class IdempotencyService {
  constructor(@InjectDb() private readonly db: dbClient.DB) {}
  private hash(payload: any) {
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  }

  public async begin(key: string, payload: any) {
    const requestHash = this.hash(payload);

    const [existing] = await this.db
      .select()
      .from(idempotencyKeys)
      .where(eq(idempotencyKeys.key, key));

    if (existing) {
      // compare stored hash with incoming hash
      if (existing.requestHash !== requestHash) {
        throw new ConflictException(
          'Idempotency key reused with different payloadddd',
        );
      }

      if (existing.status === IDEMPOTENCY_STATUS.COMPLETED) {
        return existing;
      }

      throw new ConflictException('Request already in progress');
    }

    const [record] = await this.db
      .insert(idempotencyKeys)
      .values({
        key,
        requestHash,
        status: IDEMPOTENCY_STATUS.IN_PROGRESS,
      })
      .returning();

    return record;
  }

  public async complete(key: string, response: any) {
    await this.db
      .update(idempotencyKeys)
      .set({
        status: IDEMPOTENCY_STATUS.COMPLETED,
        response,
      })
      .where(eq(idempotencyKeys.key, key));
  }
}
