import { assertDemoRequestAllowed, AuthGuard } from '../src/auth/auth.guard';
import { ServicesController } from '../src/api/services.controller';
import { CONFIG } from '../src/config';

describe('Uji Telegram', () => {
  const controller = new ServicesController({} as never, {} as never, {} as never);
  afterEach(() => { Object.assign(CONFIG, { TELEGRAM_BOT_TOKEN: '', TELEGRAM_CHAT_ID: '' }); jest.restoreAllMocks(); });

  it.each([[200, 'sent'], [401, 'token'], [404, 'token'], [400, 'chat'], [403, 'blocked'], [500, 'network']])('HTTP %i menjadi %s', async (status, result) => {
    Object.assign(CONFIG, { TELEGRAM_BOT_TOKEN: 'rahasia', TELEGRAM_CHAT_ID: '7' });
    const fetch = jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{}', { status }));
    expect(await controller.checkTelegram()).toEqual({ result });
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toMatchObject({ chat_id: '7' });
  });

  it('tidak membocorkan token saat koneksi gagal dan tidak mengirim bila belum diatur', async () => {
    const fetch = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('gagal ke https://api.telegram.org/botrahasia'));
    expect(await controller.checkTelegram()).toEqual({ result: 'unconfigured' });
    expect(fetch).not.toHaveBeenCalled();
    Object.assign(CONFIG, { TELEGRAM_BOT_TOKEN: 'rahasia', TELEGRAM_CHAT_ID: '7' });
    expect(await controller.checkTelegram()).toEqual({ result: 'network' });
  });

  it('tertutup bagi teknisi dan sesi demo', async () => {
    expect(() => assertDemoRequestAllowed({ method: 'POST', originalUrl: '/api/services/telegram/check' } as never)).toThrow();
    const guard = (role: string) => new AuthGuard({ enabled: true, current: async () => ({ role }) } as never,
      { getAllAndOverride: (key: string, [handler]: [object]) => Reflect.getMetadata(key, handler) } as never)
      .canActivate({ getHandler: () => controller.checkTelegram, getClass: () => ServicesController, switchToHttp: () => ({ getRequest: () => ({ method: 'POST', headers: { 'x-mm-client': 'web' } }) }) } as never);
    await expect(guard('teknisi')).rejects.toThrow('izin');
    await expect(guard('supervisor')).resolves.toBe(true);
    await expect(guard('owner')).resolves.toBe(true);
  });
});
