import { Body, Controller, ForbiddenException, Get, Param, Post, Query, Req, Res, SetMetadata } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from '../auth/auth.service';
import { AuditService } from './audit.service';
import { ComponentsService } from './components.service';
import { DemoSessionService } from './demo-session.service';
import {
  CompareProcurementDto,
  ComponentIdentityDto,
  CreateComponentDto,
  CreateSupplierOfferDto,
  CreateVerificationDto,
  DecidePurchaseOrderDto,
  DispatchPurchaseOrderDto,
  DraftPurchaseOrderDto,
  GoodsReceiptDto,
  HpuIdentityDto,
  ReserveStockDto,
  RecordCompatibilityDto,
  UpdatePurchaseOrderDraftDto,
} from './procurement.dto';
import { ProcurementService } from './procurement.service';
import { SupplierOffersService } from './supplier-offers.service';
import { type ActorContext, VerificationService } from './verification.service';

@Controller()
export class ProcurementController {
  constructor(
    private readonly auth: AuthService,
    private readonly demo: DemoSessionService,
    private readonly components: ComponentsService,
    private readonly verifications: VerificationService,
    private readonly procurement: ProcurementService,
    private readonly audit: AuditService,
    private readonly supplierOffers: SupplierOffersService,
  ) {}

  private async actorFrom(req: Request): Promise<ActorContext> {
    // A logged-in account always wins over a leftover demo cookie, matching AuthGuard's order.
    const loggedIn = this.auth.enabled ? await this.auth.current(req) : null;
    if (loggedIn) {
      return { username: loggedIn.username, role: loggedIn.role, demoSessionId: null };
    }
    const cachedDemo = (req as any).demoSession;
    const demoSession = cachedDemo ?? (await this.demo.resolve(req).catch(() => null));
    if (demoSession) {
      return {
        username: `demo:${demoSession.id}:${demoSession.active_role}`,
        role: demoSession.active_role,
        demoSessionId: demoSession.id,
      };
    }
    const headerRole = String(req.headers['x-role'] ?? 'teknisi').toLowerCase();
    const role = ['owner', 'supervisor', 'teknisi', 'procurement'].includes(headerRole) ? headerRole : 'teknisi';
    return { username: `local-${role}`, role, demoSessionId: null };
  }

  // ------------------------------------------------------------------ Components (3D & list fallback)
  @Get('components')
  async listComponents(@Req() req: Request, @Query('pump_id') pumpId: string) {
    const actor = await this.actorFrom(req);
    return this.components.listForPump(pumpId, actor.demoSessionId);
  }

  @Get('components/:id')
  async componentDetail(@Req() req: Request, @Param('id') id: string) {
    const actor = await this.actorFrom(req);
    return this.components.getComponentDetail(id, actor.role, actor.demoSessionId);
  }

  @Post('components')
  @SetMetadata('roles', ['supervisor'])
  async createComponent(@Req() req: Request, @Body() dto: CreateComponentDto) {
    return this.components.createComponent(dto, await this.requireAssetEditor(req));
  }

  @Post('components/:id/identity')
  @SetMetadata('roles', ['supervisor'])
  async updateComponentIdentity(@Req() req: Request, @Param('id') id: string, @Body() dto: ComponentIdentityDto) {
    return this.components.updateIdentity(id, dto, await this.requireAssetEditor(req));
  }

  @Post('pumps/:id/identity')
  @SetMetadata('roles', ['supervisor'])
  async updateHpuIdentity(@Req() req: Request, @Param('id') id: string, @Body() dto: HpuIdentityDto) {
    return this.components.updateHpuIdentity(id, dto, await this.requireAssetEditor(req));
  }

  @Post('components/:id/compatibilities')
  @SetMetadata('roles', ['supervisor'])
  async recordCompatibility(@Req() req: Request, @Param('id') id: string, @Body() dto: RecordCompatibilityDto) {
    const actor = await this.requireAssetEditor(req);
    return this.procurement.recordCompatibility(id, dto, actor);
  }

  private async requireAssetEditor(req: Request) {
    const actor = await this.actorFrom(req);
    if (actor.demoSessionId || !['owner', 'supervisor'].includes(actor.role)) {
      throw new ForbiddenException('Perubahan data aset memerlukan akun supervisor atau owner.');
    }
    return actor;
  }

  // ------------------------------------------------------------------ Technical Verifications
  @Get('verifications')
  async listVerifications(
    @Req() req: Request,
    @Query('case_id') caseId?: string,
    @Query('component_id') componentId?: string,
  ) {
    const actor = await this.actorFrom(req);
    return this.verifications.list({ caseId, componentId, demoSessionId: actor.demoSessionId });
  }

  @Post('verifications')
  async createVerification(@Req() req: Request, @Body() dto: CreateVerificationDto) {
    const actor = await this.actorFrom(req);
    return this.verifications.createOrUpdate(dto, actor);
  }

  // ------------------------------------------------------------------ Inventory Check, Reservations & Catalog
  @Get('procurement/inventory-check')
  async inventoryCheck(@Req() req: Request, @Query('part') part: string, @Query('qty') qty = '1') {
    const actor = await this.actorFrom(req);
    return this.procurement.checkInventory(part, Number(qty) || 1, actor.demoSessionId);
  }

  @Post('procurement/reservations')
  async reserveStock(@Req() req: Request, @Body() dto: ReserveStockDto) {
    const actor = await this.actorFrom(req);
    return this.procurement.reserveStockForCase(dto, actor);
  }

  @Post('procurement/reservations/:id/release')
  async releaseReservation(@Req() req: Request, @Param('id') id: string, @Body() body: { reason?: string }) {
    const actor = await this.actorFrom(req);
    return this.procurement.releaseReservation(id, actor, typeof body?.reason === 'string' ? body.reason.slice(0, 500) : undefined);
  }

  @Get('procurement/catalog')
  async searchCatalog(
    @Query('spare_part_id') sparePartId: string,
    @Query('qty') qty = '1',
    @Query('include_expired') includeExpired = 'false',
    @Query('component_id') componentId?: string,
  ) {
    return this.procurement.searchSupplierCatalog(sparePartId, Number(qty) || 1, includeExpired === 'true', componentId);
  }

  @Get('procurement/offers')
  async listSupplierOffers(@Req() req: Request) {
    return this.supplierOffers.list(await this.actorFrom(req));
  }

  @Post('procurement/offers')
  async createSupplierOffer(@Req() req: Request, @Body() dto: CreateSupplierOfferDto) {
    return this.supplierOffers.create(dto, await this.actorFrom(req));
  }

  @Post('procurement/offers/:id/withdraw')
  async withdrawSupplierOffer(@Req() req: Request, @Param('id') id: string) {
    return this.supplierOffers.withdraw(id, await this.actorFrom(req));
  }

  @Post('procurement/compare')
  async compare(@Body() dto: CompareProcurementDto) {
    return this.procurement.compareOptions(dto);
  }

  // ------------------------------------------------------------------ Purchase Orders
  @Get('procurement/purchase-orders')
  async listPurchaseOrders(@Req() req: Request) {
    const actor = await this.actorFrom(req);
    return this.procurement.listPurchaseOrders(actor.demoSessionId);
  }

  @Get('procurement/purchase-orders/:id')
  async getPurchaseOrder(@Req() req: Request, @Param('id') id: string) {
    const actor = await this.actorFrom(req);
    return this.procurement.getPurchaseOrder(id, actor.demoSessionId);
  }

  @Post('procurement/purchase-orders')
  async draftPurchaseOrder(@Req() req: Request, @Body() dto: DraftPurchaseOrderDto) {
    const actor = await this.actorFrom(req);
    return this.procurement.draftPurchaseOrder(dto, actor);
  }

  @Post('procurement/purchase-orders/:id/update')
  async updateDraft(@Req() req: Request, @Param('id') id: string, @Body() dto: UpdatePurchaseOrderDraftDto) {
    const actor = await this.actorFrom(req);
    return this.procurement.updateDraftPurchaseOrder(id, dto, actor);
  }

  @Post('procurement/purchase-orders/:id/submit')
  async submitForApproval(@Req() req: Request, @Param('id') id: string) {
    const actor = await this.actorFrom(req);
    return this.procurement.submitPurchaseOrder(id, actor);
  }

  @Post('procurement/purchase-orders/:id/approve')
  @SetMetadata('roles', ['supervisor'])
  async approvePo(@Req() req: Request, @Param('id') id: string, @Body() dto: DecidePurchaseOrderDto) {
    const actor = await this.actorFrom(req);
    return this.procurement.decidePurchaseOrder(id, 'APPROVED', dto.note, actor);
  }

  @Post('procurement/purchase-orders/:id/reject')
  @SetMetadata('roles', ['supervisor'])
  async rejectPo(@Req() req: Request, @Param('id') id: string, @Body() dto: DecidePurchaseOrderDto) {
    const actor = await this.actorFrom(req);
    return this.procurement.decidePurchaseOrder(id, 'REJECTED', dto.note, actor);
  }

  @Post('procurement/purchase-orders/:id/cancel')
  async cancelPo(@Req() req: Request, @Param('id') id: string, @Body() dto: DecidePurchaseOrderDto) {
    const actor = await this.actorFrom(req);
    return this.procurement.cancelPurchaseOrder(id, dto.note, actor);
  }

  @Post('procurement/purchase-orders/:id/dispatch')
  @SetMetadata('roles', ['supervisor', 'procurement'])
  async dispatchPo(@Req() req: Request, @Param('id') id: string, @Body() dto: DispatchPurchaseOrderDto) {
    const actor = await this.actorFrom(req);
    return this.procurement.dispatchPurchaseOrder(id, dto.idempotency_key, actor);
  }

  @Post('procurement/purchase-orders/:id/retry-notification')
  @SetMetadata('roles', ['supervisor', 'procurement'])
  async retryNotification(@Req() req: Request, @Param('id') id: string) {
    const actor = await this.actorFrom(req);
    return this.procurement.retryPoNotification(id, actor);
  }

  @Post('procurement/purchase-orders/:id/receipts')
  async recordReceipt(@Req() req: Request, @Param('id') id: string, @Body() dto: GoodsReceiptDto) {
    const actor = await this.actorFrom(req);
    return this.procurement.recordGoodsReceipt(id, dto, actor);
  }

  // ------------------------------------------------------------------ PDF Downloads
  @Get('procurement/purchase-orders/:id/pdf')
  async downloadPoPdf(@Req() req: Request, @Param('id') id: string, @Res() res: Response) {
    const actor = await this.actorFrom(req);
    const { filename, buffer } = await this.procurement.buildPoPdf(id, actor.demoSessionId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(buffer);
  }

  @Get('work-orders/:id/pdf')
  async downloadWoPdf(@Req() req: Request, @Param('id') id: string, @Res() res: Response) {
    const actor = await this.actorFrom(req);
    const { filename, buffer } = await this.procurement.buildWoPdf(id, actor.demoSessionId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(buffer);
  }

  // ------------------------------------------------------------------ Audit Events & Verified RAG
  @Get('audit-events')
  async listAuditEvents(
    @Req() req: Request,
    @Query('entity_type') entityType?: string,
    @Query('entity_id') entityId?: string,
    @Query('limit') limit = '50',
  ) {
    const actor = await this.actorFrom(req);
    return this.audit.list({
      entityType,
      entityId,
      demoSessionId: actor.demoSessionId,
      limit: Number(limit) || 50,
    });
  }

  @Post('case-history/:id/verify')
  @SetMetadata('roles', ['supervisor'])
  async verifyCaseHistory(@Req() req: Request, @Param('id') id: string) {
    const actor = await this.actorFrom(req);
    return this.procurement.verifyCaseHistoryForRag(id, actor);
  }
}
