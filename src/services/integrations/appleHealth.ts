import type { HealthProvider } from './types';

/**
 * Apple Health (HealthKit) adapter.
 *
 * HealthKit is only reachable from a native iOS app. In the Expo/React Native build this adapter is
 * implemented with `react-native-health` (or `@kingstinct/react-native-healthkit`), mapping:
 *   energy   → HKQuantityTypeIdentifierBasalEnergyBurned, ActiveEnergyBurned
 *   steps    → HKQuantityTypeIdentifierStepCount
 *   heart    → HeartRate, RestingHeartRate
 *   hrv      → HeartRateVariabilitySDNN
 *   workouts → HKWorkoutType (HKWorkoutActivityTypeSwimming, Running, Cycling, TraditionalStrengthTraining)
 *   sleep    → HKCategoryTypeIdentifierSleepAnalysis
 * Each sample's HKSource bundle id and UUID are stored as `externalId` so re-syncs update instead of duplicating.
 * On the web there is no HealthKit, so this adapter reports itself unavailable.
 */
export const appleHealth: HealthProvider = {
  id: 'apple_health',
  isAvailable: () => false,
  unavailableReason: 'Apple Health can only be read by the native iOS app. Web browsers have no access to HealthKit.',
  requirements: [
    'Native iOS build (Expo dev client / EAS build)',
    'HealthKit capability and entitlement in the Apple Developer account',
    'NSHealthShareUsageDescription text in Info.plist',
  ],
  async requestPermissions() {
    throw new Error(this.unavailableReason);
  },
  async fetch() {
    throw new Error(this.unavailableReason);
  },
};
