import { api } from '../api';
import { usePolling } from '../usePolling';

/** Asked only when the job lists a part. There is no default: the answer decides whether warehouse stock goes down. */
export default function PartInstalled({ partId, value, onChange, disabled }: { partId: string; value: boolean | null; onChange: (value: boolean) => void; disabled?: boolean }) {
  const stock = usePolling(api.inventory, 60000, true, ['inventory']);
  const name = stock.data?.find(p => p.part_id === partId)?.name ?? partId;
  const option = (answer: boolean, label: string, text: string) => <label className={`choice${value === answer ? ' is-on' : ''}`}><input type="radio" name="part-installed" checked={value === answer} disabled={disabled} onChange={() => onChange(answer)} /><span><b>{label}</b><small>{text}</small></span></label>;
  return <fieldset className="choices"><legend>Apakah {name} dipasang di mesin?</legend>
    {option(true, 'Ya, sudah dipasang', 'Stok gudang berkurang.')}
    {option(false, 'Tidak dipakai', 'Stok gudang tetap. Barang yang disisihkan untuk pekerjaan ini tersedia lagi.')}
  </fieldset>;
}
