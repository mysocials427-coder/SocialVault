export interface ResetEntry {
  codeHash: string;
  expiresAt: number;
  used: boolean;
  requestTimestamps: number[];
}

const globalForReset = globalThis as unknown as {
  __socialVaultResetCodes?: Map<string, ResetEntry>;
};

export const resetStore =
  globalForReset.__socialVaultResetCodes ?? new Map<string, ResetEntry>();

if (!globalForReset.__socialVaultResetCodes) {
  globalForReset.__socialVaultResetCodes = resetStore;
}