import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { runInDemo, type DemoScope } from '../demo-scope';
import { MonitorService } from '../monitor/monitor.service';

/** Menjalankan permintaan sesi demo (dipasang AuthGuard) di dalam lingkup datanya sendiri. */
@Injectable()
export class DemoScopeInterceptor implements NestInterceptor {
  constructor(private readonly monitor: MonitorService) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const session = context.switchToHttp().getRequest<{ demoSession?: DemoScope }>()?.demoSession;
    if (!session) return next.handle();
    await runInDemo(session, () => this.monitor.ensureDemoStatus());
    return new Observable((subscriber) => runInDemo(session, () => next.handle().subscribe(subscriber)));
  }
}
