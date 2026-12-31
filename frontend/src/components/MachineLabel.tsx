import { Html } from '@react-three/drei';
import { useEffect } from 'react';
import type { Pump, PumpStatus } from '../types';
import { alertState, FAULT } from '../plain';
import './facility-overview.css';
import { freshnessOf, staleLabel } from './ui';
import { translate } from '../i18n/translate';

type State = Pump['status']['state'];

export const STATE_LABEL: Record<State, string> = {
  normal: 'Normal', waspada: 'Waspada', kritis: 'Kritis', sensor: 'Sensor bermasalah',
  ml_error: 'Belum bisa dinilai', 'tidak ada data': 'Tidak ada data',
};

const SHORT_STATE: Partial<Record<State, string>> = { sensor: 'Sensor', ml_error: 'Belum dinilai', 'tidak ada data': 'Tanpa data' };
const SYMBOL: Partial<Record<State, string>> = { normal: '●', waspada: '▲', kritis: '✖' };

/** A calm machine shows a small chip; a hovered or troubled one shows the full card. */
export function labelMode(state: State, hovered: boolean): 'chip' | 'card' {
  return hovered || state === 'waspada' || state === 'kritis' ? 'card' : 'chip';
}

/** One plain line on why the machine has this status. */
export function labelReason(status: PumpStatus): string {
  if (status.stale_reason) return `Data sensor: ${status.stale_reason}`;
  const fault = status.label ? FAULT[status.label] : undefined;
  return fault?.problem ?? STATE_LABEL[status.state] ?? status.state;
}

type Props = { pump: Pump; hovered: boolean; active: boolean; dimmed: boolean; onSelect: (id: string) => void; onHover?: (hovered: boolean) => void };

export function MachineLabelContent({ pump, hovered, active, dimmed, onSelect, onHover }: Props) {
  // The label can disappear under the pointer, and then no leave event arrives.
  useEffect(() => () => onHover?.(false), [onHover]);
  const danger = !!pump.danger_case, state = alertState(pump), stale = !danger && pump.status.stale;
  const stateName = danger ? 'Bahaya belum selesai' : stale ? staleLabel(pump.status.stale_reason) : STATE_LABEL[state] ?? state;
  const shortState = danger ? 'Bahaya' : stale ? freshnessOf(pump.status) === 'invalid' ? 'Data tidak valid' : 'Data lama' : SHORT_STATE[state] ?? STATE_LABEL[state];
  const mode = labelMode(state, hovered);
  const reason = danger ? 'Laporan bahaya belum selesai diperiksa' : state === 'normal' ? (pump.is_demo ? 'Normal, dari data simulasi' : 'Sensor mesin normal') : labelReason(pump.status);
  return (
    <button
      type="button"
      className={`unit-chip${mode === 'card' ? ' unit-card' : ''}`}
      style={dimmed ? { opacity: 0.4 } : undefined}
      data-status={state}
      aria-pressed={active}
      aria-label={`${pump.id}, ${translate(stateName)}${pump.is_demo ? `, ${translate('data simulasi')}` : ''}`}
      onClick={(event) => { event.stopPropagation(); onSelect(pump.id); }}
      onPointerEnter={() => onHover?.(true)}
      onPointerLeave={() => onHover?.(false)}
    >
      <span className="unit-card-head">
        <span className="unit-chip-symbol" aria-hidden="true">{SYMBOL[state] ?? '◆'}</span>
        <span className="unit-chip-id">{pump.id}{(stale || state !== 'normal') && <span className="unit-chip-status"> {shortState}</span>}</span>
        {pump.is_demo && <span className="unit-chip-sim">Simulasi</span>}
      </span>
      {mode === 'card' && (
        <span className="unit-card-body">
          <span className="unit-card-reason">{reason}</span>
        </span>
      )}
    </button>
  );
}

/** The label anchored beside a machine in the 3D view. */
export function MachineLabel({ position, compact, ...props }: Props & { position: [number, number, number]; compact: boolean }) {
  return (
    <Html position={position} center distanceFactor={compact ? undefined : 0.025} zIndexRange={[props.hovered ? 20 : alertState(props.pump) === 'kritis' ? 12 : props.pump.status.state === 'waspada' ? 11 : 5, 0]}>
      <MachineLabelContent {...props} />
    </Html>
  );
}
