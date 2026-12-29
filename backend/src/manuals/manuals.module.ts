import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ManualsController } from './manuals.controller';
import { ManualsService } from './manuals.service';

@Module({ imports: [AuthModule], controllers: [ManualsController], providers: [ManualsService], exports: [ManualsService] })
export class ManualsModule {}
