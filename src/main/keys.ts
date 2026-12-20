// Settings → Claude & keys: save/remove/check your Anthropic and Hevy keys.
// Keys are encrypted by secrets.ts; the window only ever sees "saved" and the last 4 characters.
import type { KeyName, KeysInfo } from '@shared/api'
import type { SecretName, SecretStore } from './secrets'

const SECRET: Record<KeyName, SecretName> = { anthropic: 'anthropic-api-key', hevy: 'hevy-api-key' }

/** Each key is tested with its service before saving, so a typo shows up immediately. */
export type KeyTester = (name: KeyName, value: string) => Promise<void>

export class Keys {
  constructor(
    private secrets: SecretStore,
    private test: KeyTester
  ) {}

  get(name: KeyName): Promise<string | null> {
    return this.secrets.get(SECRET[name])
  }

  async info(): Promise<KeysInfo> {
    const one = async (n: KeyName) => {
      const hint = await this.secrets.hint(SECRET[n])
      return { saved: !!hint, hint }
    }
    return { keychain: await this.secrets.available(), anthropic: await one('anthropic'), hevy: await one('hevy') }
  }

  async save(name: KeyName, value: string): Promise<KeysInfo> {
    const key = value.trim()
    if (!key) throw new Error('The key is empty.')
    if (key.length > 500 || /\s/.test(key)) throw new Error("That doesn't look like an API key.")
    await this.test(name, key)
    await this.secrets.set(SECRET[name], key)
    return this.info()
  }

  async remove(name: KeyName): Promise<KeysInfo> {
    await this.secrets.remove(SECRET[name])
    return this.info()
  }
}
