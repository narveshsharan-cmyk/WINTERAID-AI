import { StoreRepository } from './storeRepository.js';
import { DynamoRepository } from './dynamoRepository.js';

/**
 * Returns DynamoRepository when STORAGE_MODE=aws, otherwise Local JSON StoreRepository.
 */
export function createRepository(options = {}) {
  const mode = options.storageMode || process.env.STORAGE_MODE || 'local';
  if (mode === 'aws') {
    return new DynamoRepository(options);
  }
  return new StoreRepository(options);
}
