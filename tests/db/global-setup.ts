// @ts-expect-error -- plain ESM helper script without type declarations
import { startCluster } from '../../scripts/pg-test-cluster.mjs'

export default async function setup({ provide }: { provide: (key: string, value: unknown) => void }) {
  const { url, stop } = (await startCluster()) as { url: string; stop: () => Promise<void> }
  provide('databaseUrl', url)
  return async () => {
    await stop()
  }
}
