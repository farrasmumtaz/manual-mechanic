import { AsyncLocalStorage } from 'async_hooks';

/** Mesin yang rusak di setiap skenario "Coba Demo". Mesin lain memakai data sensor bersama. */
export const DEMO_PUMP = 'Pump-03';
/** Tingkat kerusakan memakai siklus nyata dari bank UCI pada profiles.json, atau satu sensor yang mati. */
export const DEMO_FAULTS: Record<string, { bank: string; level: string } | { dropout: string }> = {
  normal_procurement: { bank: 'valve', level: '73' },
  stock_sufficient: { bank: 'pump', level: '1' },
  invalid_sensor: { dropout: 'VS1' },
  ambiguous_part: { bank: 'valve', level: '80' },
  offer_expired: { bank: 'valve', level: '73' },
  telegram_failure: { bank: 'valve', level: '73' },
};

export interface DemoScope { id: string; scenario: string }
const scope = new AsyncLocalStorage<DemoScope | null>();
export const demoScope = (): DemoScope | null => scope.getStore() ?? null;
/** Pemilik data pada permintaan ini: ID sesi demo, atau null untuk data operasional. */
export const demoSessionId = (): string | null => demoScope()?.id ?? null;
export const runInDemo = <T>(session: DemoScope, work: () => T): T => scope.run({ id: session.id, scenario: session.scenario }, work);
export const runOutsideDemo = <T>(work: () => T): T => scope.run(null, work);
