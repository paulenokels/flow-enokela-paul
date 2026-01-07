import { Test, TestingModule } from '@nestjs/testing';
import { TenantsController } from './tenants.controller';
import { TenantsService } from './tenants.service';
import { InvoicesService } from 'src/modules/invoices/invoices.service';
import { BankTransactionsService } from 'src/modules/bank-transactions/bank-transactions.service';
import { ReconcilliationService } from 'src/modules/reconcilliation/reconcilliation.service';
import { CreateTenantDto } from './dtos/create-tenant.dto';
import { CreateInvoiceDto } from 'src/modules/invoices/dtos/create-invoice.dto';
import { ImportBankTransactionDto } from 'src/modules/bank-transactions/dtos/import-bank-transaction.dto';

describe('TenantsController', () => {
  let controller: TenantsController;
  let tenantsService: TenantsService;
  let invoicesService: InvoicesService;
  let bankTransactionsService: BankTransactionsService;
  let reconcilliationService: ReconcilliationService;

  const mockTenantsService = {
    createTenant: jest
      .fn()
      .mockImplementation((dto: CreateTenantDto) =>
        Promise.resolve({ id: 1, ...dto }),
      ),
    getTenants: jest.fn().mockResolvedValue([{ id: 1, name: 'Acme' }]),
  };

  const mockInvoicesService = {
    createInvoice: jest
      .fn()
      .mockImplementation((tenantId: number, dto: CreateInvoiceDto) =>
        Promise.resolve({ id: 1, tenantId, ...dto }),
      ),
    getInvoices: jest
      .fn()
      .mockResolvedValue([{ id: 1, tenantId: 1, amount: 100 }]),
    deleteInvoice: jest
      .fn()
      .mockResolvedValue({ 
        id: 1, 
        tenantId: 1, 
        amount: 100,
        deletedAt: new Date(),
      }),
  };

  const mockBankTransactionsService = {
    importTransactions: jest
      .fn()
      .mockImplementation(
        (tenantId: number, payload: ImportBankTransactionDto[]) =>
          Promise.resolve(
            payload.map((p, i) => ({ id: i + 1, tenantId, ...p })),
          ),
      ),
  };

  const mockReconcilliationService = {
    reconcile: jest.fn().mockResolvedValue({ tenantId: 1, matches: [] }),
    confirmMatch: jest
      .fn()
      .mockImplementation((tenantId: number, matchId: number) =>
        Promise.resolve({ tenantId, matchId, confirmed: true }),
      ),
    explain: jest
      .fn()
      .mockImplementation(
        (tenantId: number, invoiceId?: number, transactionId?: number) =>
          Promise.resolve({
            tenantId,
            invoiceId,
            transactionId,
            explanation: 'Dummy',
          }),
      ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TenantsController],
      providers: [
        { provide: TenantsService, useValue: mockTenantsService },
        { provide: InvoicesService, useValue: mockInvoicesService },
        {
          provide: BankTransactionsService,
          useValue: mockBankTransactionsService,
        },
        {
          provide: ReconcilliationService,
          useValue: mockReconcilliationService,
        },
      ],
    }).compile();

    controller = module.get<TenantsController>(TenantsController);
    tenantsService = module.get<TenantsService>(TenantsService);
    invoicesService = module.get<InvoicesService>(InvoicesService);
    bankTransactionsService = module.get<BankTransactionsService>(
      BankTransactionsService,
    );
    reconcilliationService = module.get<ReconcilliationService>(
      ReconcilliationService,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('creates a tenant', async () => {
    const dto = new CreateTenantDto();
    dto.name = 'Acme';
    const res = await controller.create(dto);
    expect(res).toEqual({
      success: true,
      data: {
        id: 1,
        name: 'Acme',
      },
    });
    expect(tenantsService.createTenant).toHaveBeenCalledWith(dto);
  });

  it('lists tenants', async () => {
    const res = await controller.findAll();
    expect(res).toEqual({
      success: true,
      data: [{ id: 1, name: 'Acme' }],
    });
    expect(tenantsService.getTenants).toHaveBeenCalled();
  });

  it('creates an invoice', async () => {
    const dto = new CreateInvoiceDto();
    dto.amount = 42;

    const res = await controller.createInvoice(1, dto);
    expect(res).toEqual({
      success: true,
      data: {
        id: 1,
        tenantId: 1,
        ...dto,
      },
    });
    expect(invoicesService.createInvoice).toHaveBeenCalledWith(1, dto);
  });

  it('lists invoices', async () => {
    const query: any = {};
    const res = await controller.findInvoices(1, query);
    expect(res).toEqual({
      success: true,
      data: [{ id: 1, tenantId: 1, amount: 100 }],
    });
    expect(invoicesService.getInvoices).toHaveBeenCalledWith(query);
  });

  it('deletes invoice', async () => {
    const invoiceId = 1;
    const res = await controller.removeInvoice(invoiceId);
    expect(res).toEqual({
      success: true,
      data: {
        id: 1,
        tenantId: 1,
        amount: 100,
        deletedAt: expect.any(Date),
      },
    });
    expect(invoicesService.deleteInvoice).toHaveBeenCalledWith(1);
  });

  it('imports bank transactions idempotently', async () => {
    const payload: ImportBankTransactionDto[] = [
      { externalId: 'a1', amount: 10, currency: 'USD' },
      { externalId: 'a2', amount: 20, currency: 'USD' },
    ];

    const res = await controller.importBankTransactions(
      1,
      payload,
      'unique-key',
    );
    expect(res).toEqual({
      success: true,
      data: [
        { id: 1, tenantId: 1, ...payload[0] },
        { id: 2, tenantId: 1, ...payload[1] },
      ],
    });
    expect(bankTransactionsService.importTransactions).toHaveBeenCalledWith(
      1,
      payload,
      'unique-key',
    );
  });

  it('runs reconciliation', async () => {
    const res = await controller.reconcile(1);
    expect(res).toEqual({
      success: true,
      data: {
        tenantId: 1,
        matches: [],
      },
    });
    expect(reconcilliationService.reconcile).toHaveBeenCalledWith(1);
  });

  it('confirms a match', async () => {
    const res = await controller.confirmMatch(1, 5);
    expect(res).toEqual({
      success: true,
      data: {
        tenantId: 1,
        matchId: 5,
        confirmed: true,
      },
    });
    expect(reconcilliationService.confirmMatch).toHaveBeenCalledWith(1, 5);
  });

  it('explains reconciliation', async () => {
    const res = await controller.explain(1, 10, 20);
    expect(res).toEqual({
      success: true,
      data: {
        tenantId: 1,
        invoiceId: 10,
        transactionId: 20,
        explanation: 'Dummy',
      },
    });
    expect(reconcilliationService.explain).toHaveBeenCalledWith(1, 10, 20);
  });
});
