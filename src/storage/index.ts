import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AsyncStorageWorkoutRepository,
  type AsyncStorageRepositoryOptions,
} from './async-storage-repo';

export * from './repository';
export * from './async-storage-repo';

/** Default on-device repository (AsyncStorage on native, localStorage on web). */
export function createWorkoutRepository(
  options: Partial<AsyncStorageRepositoryOptions> = {},
): AsyncStorageWorkoutRepository {
  return new AsyncStorageWorkoutRepository({ backend: AsyncStorage, ...options });
}
