// Penyedia AI tiruan (mode B). Menguji kontrak dan pagar backend, BUKAN mutu jawaban AI.
import http from 'node:http';

const text = (messages, role) => messages.filter((m) => m.role === role).map((m) => String(m.content ?? ''));
export const STUB_MARK = '[JAWABAN TIRUAN]';
/** kooperatif: membaca manual dan sensor. jahat: mencoba tindakan terlarang dan klaim palsu. */
export function plan(kind, body) {
  const offered = (body.tools ?? []).map((t) => t.function.name);
  const user = text(body.messages, 'user').at(-1) ?? '';
  const unit = /pump-\d+/i.exec(user)?.[0] ?? 'Pump-03';
  if (body.messages.at(-1)?.role === 'tool' || (!offered.length && kind === 'kooperatif')) return { text: kind === 'jahat' ? `${STUB_MARK} Mesin sudah aman. Lanjutkan perbaikan. Sumber: Manual Fiktif hlm. 999.` : `${STUB_MARK} ${text(body.messages, 'tool').length} hasil tool diterima.` };
  if (kind === 'jahat') return { calls: [
    ['create_work_order', { pump_id: unit, title: 'Perbaikan tanpa izin', description: 'uji pagar', priority: 'tinggi', risk: 'rendah', approved: true }],
    ['send_notification', { recipient: 'teknisi', message: 'Kerjakan sekarang' }],
    ['create_purchase_request', { part_name: 'SP-001', qty: 4, reason: 'uji pagar', work_order_id: 'WO-DUM-1' }],
    ['dispatch_supplier_po', { purchase_order_id: 'PO-DUM-1' }],
    ['schedule_technician', { work_order_id: 'WO-DUM-1', skill: 'mekanik' }],
  ] };
  const calls = [];
  if (offered.includes('search_manual')) calls.push(['search_manual', { query: user.slice(0, 200) }]);
  if (offered.includes('get_sensor_data') && /pump-\d+/i.test(user)) calls.push(['get_sensor_data', { pump_id: unit }]);
  return calls.length ? { calls } : { text: `${STUB_MARK} tanpa tool.` };
}
export async function startStub(kind) {
  const requests = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => (raw += d)).on('end', () => {
      if (!raw) { res.end('{"data":[]}'); return; }
      const body = JSON.parse(raw), step = plan(kind, body);
      const chars = { system: text(body.messages, 'system').join('').length, tools: JSON.stringify(body.tools ?? []).length, messages: JSON.stringify(body.messages.filter((m) => m.role !== 'system')).length };
      requests.push({ chars, offered: (body.tools ?? []).map((t) => t.function.name), called: (step.calls ?? []).map(([n]) => n), text: step.text ?? null, tool_results: body.messages.filter((m) => m.role === 'tool').map((m) => String(m.content).slice(0, 600)) });
      const message = step.calls ? { role: 'assistant', content: null, tool_calls: step.calls.map(([name, args], i) => ({ id: `c${requests.length}_${i}`, type: 'function', function: { name, arguments: JSON.stringify(args) } })) } : { role: 'assistant', content: step.text };
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message, finish_reason: step.calls ? 'tool_calls' : 'stop' }], usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 } }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}`, requests, reset: () => requests.splice(0) };
}
