export type SmsProviderName = 'mock' | 'semaphore';

export interface SmsMessage {
  to: string;
  message: string;
}

export interface SmsProvider {
  readonly name: SmsProviderName;
  send(message: SmsMessage): Promise<{ providerMessageId?: string }>;
}

class MockSmsProvider implements SmsProvider {
  readonly name = 'mock' as const;

  async send(_message: SmsMessage): Promise<{ providerMessageId: string }> {
    return { providerMessageId: `mock-${Date.now()}` };
  }
}

class SemaphoreSmsProvider implements SmsProvider {
  readonly name = 'semaphore' as const;

  constructor(
    private readonly apiKey: string,
    private readonly senderName?: string,
  ) {}

  async send({ to, message }: SmsMessage): Promise<{ providerMessageId?: string }> {
    const body = new URLSearchParams({
      apikey: this.apiKey,
      number: to,
      message,
    });
    if (this.senderName) body.set('sendername', this.senderName);

    const response = await fetch('https://api.semaphore.co/api/v4/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(10000),
    });
    const responseBody = await response.text();
    if (!response.ok) {
      throw new Error(`Semaphore returned HTTP ${response.status}: ${responseBody.slice(0, 300)}`);
    }

    let result: unknown;
    try {
      result = JSON.parse(responseBody);
    } catch {
      throw new Error('Semaphore returned an invalid response.');
    }
    if (!Array.isArray(result) || result.length === 0) {
      throw new Error('Semaphore did not accept the SMS message.');
    }
    const first = result[0];
    const providerMessageId =
      typeof first === 'object' && first !== null && 'message_id' in first
        ? String(first.message_id)
        : undefined;
    return { providerMessageId };
  }
}

export function createSmsProvider(
  providerName = process.env.SMS_PROVIDER || 'mock',
): SmsProvider {
  if (providerName === 'mock') return new MockSmsProvider();
  if (providerName === 'semaphore') {
    const apiKey = process.env.SEMAPHORE_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('SMS_PROVIDER is semaphore but SEMAPHORE_API_KEY is not configured.');
    }
    return new SemaphoreSmsProvider(apiKey, process.env.SEMAPHORE_SENDER_NAME?.trim());
  }
  throw new Error(`Unsupported SMS_PROVIDER "${providerName}". Use "mock" or "semaphore".`);
}
