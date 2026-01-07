import { Test, TestingModule } from '@nestjs/testing';
import { ReconcilliationService } from './reconcilliation.service';
import { matchedCandidatesTable } from 'src/db/schemas/matchedCandidates.schema';
import { DB_PROVIDER } from 'src/db/db.provider';
import { InvoicesService } from '../invoices/invoices.service';
import { BankTransactionsService } from '../bank-transactions/bank-transactions.service';

describe('ReconcilliationService', () => {
  let service: ReconcilliationService;

  it('confirms a match by updating matched_candidates.status to confirmed', async () => {
    const mockUpdated = { id: 5, tenantId: 2, status: 'confirmed' };

    // Mock transactional client
    const mockMatchedReturning = jest.fn().mockResolvedValue([mockUpdated]);
    const mockMatchedWhere = jest
      .fn()
      .mockReturnValue({ returning: mockMatchedReturning });
    const mockMatchedSet = jest
      .fn()
      .mockReturnValue({ where: mockMatchedWhere });
    const mockMatchedUpdate = jest
      .fn()
      .mockReturnValue({ set: mockMatchedSet });

    const mockInvoiceWhere = jest.fn().mockReturnValue({});
    const mockInvoiceSet = jest
      .fn()
      .mockReturnValue({ where: mockInvoiceWhere });
    const mockInvoiceUpdate = jest
      .fn()
      .mockReturnValue({ set: mockInvoiceSet });

    const mockTx: any = {
      update: jest
        .fn()
        .mockImplementation((table) =>
          table === matchedCandidatesTable
            ? mockMatchedUpdate()
            : mockInvoiceUpdate(),
        ),
    };

    const mockDb: any = {
      transaction: jest.fn(async (fn: any) => fn(mockTx)),
    };
    const mockInvoicesService: Partial<InvoicesService> = {};
    const mockBankTransactionsService: Partial<BankTransactionsService> = {};

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReconcilliationService,
        { provide: DB_PROVIDER, useValue: mockDb },
        { provide: InvoicesService, useValue: mockInvoicesService },
        {
          provide: BankTransactionsService,
          useValue: mockBankTransactionsService,
        },
      ],
    }).compile();

    service = module.get<ReconcilliationService>(ReconcilliationService);

    const res = await service.confirmMatch(2, 5);

    // Ensure we ran inside a transaction
    expect(mockDb.transaction).toHaveBeenCalled();

    // Ensure matched_candidates was updated correctly
    expect(mockMatchedUpdate).toHaveBeenCalled();
    expect(mockMatchedSet).toHaveBeenCalledWith({ status: 'confirmed' });
    expect(mockMatchedWhere).toHaveBeenCalled();
    expect(mockMatchedReturning).toHaveBeenCalled();

    // Ensure invoices were updated to matched
    expect(mockInvoiceUpdate).toHaveBeenCalled();
    expect(mockInvoiceSet).toHaveBeenCalledWith({ status: 'matched' });
    expect(mockInvoiceWhere).toHaveBeenCalled();

    expect(res).toEqual(mockUpdated);
  });

  it('returns null when no row was updated', async () => {
    const mockReturning = jest.fn().mockResolvedValue([]);
    const mockWhere = jest.fn().mockReturnValue({ returning: mockReturning });
    const mockSet = jest.fn().mockReturnValue({ where: mockWhere });
    const mockUpdate = jest.fn().mockReturnValue({ set: mockSet });

    const mockTx: any = {
      update: jest.fn().mockReturnValue({ set: mockSet }),
    };

    const mockDb: any = {
      transaction: jest.fn(async (fn: any) => fn(mockTx)),
    };
    const mockInvoicesService: Partial<InvoicesService> = {};
    const mockBankTransactionsService: Partial<BankTransactionsService> = {};

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReconcilliationService,
        { provide: DB_PROVIDER, useValue: mockDb },
        { provide: InvoicesService, useValue: mockInvoicesService },
        {
          provide: BankTransactionsService,
          useValue: mockBankTransactionsService,
        },
      ],
    }).compile();

    service = module.get<ReconcilliationService>(ReconcilliationService);

    const res = await service.confirmMatch(2, 99);
    expect(res).toBeNull();
  });
});
