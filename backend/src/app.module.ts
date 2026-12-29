import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { InventoryModule } from './inventory/inventory.module';
import { RecordsController } from './api/records.controller';
import { ServicesController } from './api/services.controller';
import { PerformanceController } from './api/performance.controller';
import { PerformanceService } from './api/performance.service';
import { KnowledgeController } from './api/knowledge.controller';
import { KnowledgeService } from './api/knowledge.service';
import { WorkOrderAssignmentController } from './api/work-order-assignment.controller';
import { ManualsModule } from './manuals/manuals.module';
import { MembershipModule } from './membership/membership.module';
import { SecurityModule } from './security/security.module';
import { AgentService } from './agent/agent.service';
import { CaseStore } from './agent/case.store';
import { LlmService } from './agent/llm.service';
import { MultiAgentOrchestrator } from './agent/multi-agent/multi-agent.orchestrator';
import { A2aAdapterService } from './a2a/a2a.adapter';
import { A2aController } from './a2a/a2a.controller';
import { ModelGatewayService } from './llm/model-gateway.service';
import { ApiController } from './api/api.controller';
import { DemoScopeInterceptor } from './api/demo-scope.interceptor';
import { DbModule } from './db/db.module';
import { MlService } from './ml/ml.service';
import { MonitorService } from './monitor/monitor.service';
import { StatusStore } from './monitor/status.store';
import { RagService } from './rag/rag.service';
import { SimService } from './sim/sim.service';
import { ToolsService } from './tools/tools.service';
import { NotificationDispatcher, OutboxFlushInterceptor } from './tools/notification-dispatcher.service';
import { ProcurementCoreModule } from './procurement/procurement.module';
import { ComponentsService } from './procurement/components.service';
import { VerificationService } from './procurement/verification.service';
import { ProcurementService } from './procurement/procurement.service';
import { SupplierOffersService } from './procurement/supplier-offers.service';
import { DemoController } from './procurement/demo.controller';
import { ProcurementController } from './procurement/procurement.controller';

@Module({
  imports: [DbModule, SecurityModule, AuthModule, InventoryModule, ProcurementCoreModule, MembershipModule, ManualsModule],
  controllers: [
    ApiController,
    RecordsController,
    ServicesController,
    PerformanceController,
    KnowledgeController,
    WorkOrderAssignmentController,
    DemoController,
    ProcurementController,
    A2aController,
  ],
  providers: [
    MlService,
    SimService,
    RagService,
    PerformanceService,
    KnowledgeService,
    ToolsService,
    NotificationDispatcher,
    { provide: APP_INTERCEPTOR, useClass: OutboxFlushInterceptor },
    { provide: APP_INTERCEPTOR, useClass: DemoScopeInterceptor },
    CaseStore,
    ModelGatewayService,
    LlmService,
    MultiAgentOrchestrator,
    A2aAdapterService,
    StatusStore,
    AgentService,
    MonitorService,
    ComponentsService,
    VerificationService,
    ProcurementService,
    SupplierOffersService,
  ],
})
export class AppModule {}
