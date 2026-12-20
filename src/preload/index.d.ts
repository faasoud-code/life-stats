import type { LifeApi } from '../shared/api'

declare global {
  interface Window {
    life: LifeApi
  }
}

export {}
