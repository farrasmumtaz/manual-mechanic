import { Global, Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { AuditService } from './audit.service';
import { DemoSessionService } from './demo-session.service';
import { PdfBuilderService } from './pdf.builder';

@Global()
@Module({
  imports: [DbModule],
  providers: [AuditService, PdfBuilderService, DemoSessionService],
  exports: [AuditService, PdfBuilderService, DemoSessionService],
})
export class ProcurementCoreModule {}
