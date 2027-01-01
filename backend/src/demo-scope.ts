import { AsyncLocalStorage } from 'async_hooks';

/** Mesin yang rusak di setiap skenario "Coba Demo". Mesin lain memakai data sensor bersama. */
export const DEMO_PUMP = 'Pump-03';
/** Tingkat kerusakan memakai siklus nyata dari bank UCI pada profiles.json, atau satu sensor yang mati. */
export const DEMO_FAULTS: Record<string, { bank: string; level: string } | { dropout: string } | { healthy: true }> = {
  normal_procurement: { bank: 'valve', level: '73' },
  stock_sufficient: { bank: 'pump', level: '1' },
  invalid_sensor: { dropout: 'VS1' },
  ambiguous_part: { bank: 'valve', level: '80' },
  offer_expired: { bank: 'valve', level: '73' },
  telegram_failure: { bank: 'valve', level: '73' },
  // Sensor tetap normal: model tidak menilai selang, jadi kebocorannya hanya diketahui dari laporan orang.
  burst_hose: { healthy: true },
};

/** Stok awal suku cadang yang diceritakan skenario. Isi gudang asli berubah-ubah, jadi tidak boleh menentukan jalannya demo. */
const COIL_EMPTY = { 'SP-002': 0 };
const DEMO_STOCK: Record<string, Record<string, number>> = {
  normal_procurement: COIL_EMPTY,
  stock_sufficient: { 'SP-001': 2 },
  ambiguous_part: COIL_EMPTY,
  offer_expired: COIL_EMPTY,
  telegram_failure: COIL_EMPTY,
};

export interface DemoScope { id: string; scenario: string }
const scope = new AsyncLocalStorage<DemoScope | null>();
export const demoScope = (): DemoScope | null => scope.getStore() ?? null;
/** Pemilik data pada permintaan ini: ID sesi demo, atau null untuk data operasional. */
export const demoSessionId = (): string | null => demoScope()?.id ?? null;
/** Stok di rak pada permintaan ini: angka skenario di dalam sesi demo, selain itu stok gudang asli. */
export const shelfStock = (part: { part_id: string; stock: number | null }): number =>
  DEMO_STOCK[demoScope()?.scenario ?? '']?.[part.part_id] ?? Number(part.stock ?? 0);
/** Teknisi contoh bawaan, satu-satunya yang boleh terlihat di demo. */
export const EXAMPLE_TECHNICIANS: Record<string, string> = { 'T-01': 'Andi Pratama', 'T-02': 'Budi Santoso', 'T-03': 'Citra Lestari', 'T-04': 'Dewi Anggraini', 'T-05': 'Eko Wahyudi', 'T-06': 'Fajar Nugroho' };
export const isExampleTechnician = (id: string): boolean => id in EXAMPLE_TECHNICIANS;
/** Baris contoh bisa diganti menjadi nama anggota tim asli, jadi demo memakai nama bawaannya, bukan isi database. */
export const technicianName = (technician?: { id: string; name: string | null } | null): string | null =>
  !technician ? null : demoScope() ? EXAMPLE_TECHNICIANS[technician.id] ?? null : technician.name;
const OFFER_DAYS = 14;
/**
 * Masa berlaku penawaran. Tanggal katalog contoh ditulis sekali saat data awal dibuat, jadi tanpa ini semua supplier contoh
 * kedaluwarsa bersamaan. Penawaran berakhiran -EXP memang disiapkan kedaluwarsa; penawaran asli tidak diubah.
 */
export const offerValidUntil = (offer: { id: string; is_demo: boolean; valid_until: Date }): Date =>
  offer.is_demo && !offer.id.endsWith('-EXP')
    ? new Date(Math.max(offer.valid_until.getTime(), Date.now() + OFFER_DAYS * 86400_000))
    : offer.valid_until;
export const runInDemo = <T>(session: DemoScope, work: () => T): T => scope.run({ id: session.id, scenario: session.scenario }, work);
export const runOutsideDemo = <T>(work: () => T): T => scope.run(null, work);
