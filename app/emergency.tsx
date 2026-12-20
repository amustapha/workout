import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS } from '../src/components/onboarding/theme';
import { getLocalizedEmergencyGuidance, isSafetyBlockedState } from '../src/engine';
import { useWorkoutStore } from '../src/state/workout-store';

export default function EmergencyScreen() {
  const router = useRouter();
  const {
    profile,
    safetyDecision,
    acknowledgeClinicianClearance,
    reopenSafetyScreen,
  } = useWorkoutStore();
  const [busy, setBusy] = useState(false);

  const emergencyInfo = getLocalizedEmergencyGuidance(profile?.timezone);
  const state = safetyDecision?.state;
  const isReviewMode = state === 'review';
  const isUrgentMode = state === 'urgent';
  const isBlocked = state !== undefined && isSafetyBlockedState(state);

  const handleCallEmergency = () => {
    const primaryDigits = emergencyInfo.emergencyNumber.split('/')[0]?.trim() ?? '112';
    void Linking.openURL(`tel:${primaryDigits}`).catch(() => undefined);
  };

  const handleClinicianCleared = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await acknowledgeClinicianClearance();
      if (result) {
        router.replace('/');
      } else {
        router.replace('/onboarding');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReturnToScreen = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (!isBlocked) {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace(profile && safetyDecision ? '/' : '/onboarding');
        }
        return;
      }
      await reopenSafetyScreen();
      router.replace('/onboarding');
    } finally {
      setBusy(false);
    }
  };

  if (isReviewMode) {
    return (
      <SafeAreaView style={styles.reviewSafe} edges={['top', 'bottom', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.reviewCard} testID="offline-review-screen">
            <Text style={styles.reviewBadge}>MEDICAL REVIEW RECOMMENDED</Text>
            <Text style={styles.reviewTitle}>Guided workouts are paused for your safety</Text>
            <Text style={styles.reviewBody}>
              Symptoms such as breathlessness at rest, while dressing, or on a slow flat walk, unexplained dizziness, exertional chest discomfort, or ankle swelling should be evaluated by a clinician before starting guided workouts or fitness tests.
            </Text>
            <Text style={styles.reviewBody}>
              Zero workout timers are running. Once a clinician has assessed and cleared you for exercise, you can unlock your personalized plan below.
            </Text>

            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void handleClinicianCleared()}
              style={styles.reviewPrimaryBtn}
              testID="offline-clinician-cleared-btn"
            >
              <Text style={styles.reviewPrimaryBtnText}>
                {busy ? 'Updating...' : "I've been cleared by a clinician"}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void handleReturnToScreen()}
              style={styles.secondaryBtn}
              testID="offline-retake-screen-btn"
            >
              <Text style={styles.secondaryBtnText}>Re-take health &amp; safety screen</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.emergencySafe} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.emergencyCard} testID="offline-emergency-screen">
          <Text style={styles.emergencyBadge}>
            {isUrgentMode ? 'URGENT CLINICAL STOP' : 'EMERGENCY HARD STOP · OFFLINE'}
          </Text>
          <Text style={styles.emergencyTitle}>
            {isUrgentMode
              ? 'Stop exercising and seek urgent medical assessment'
              : 'Stop immediately and seek emergency medical care'}
          </Text>
          <Text style={styles.emergencyBody}>
            {isUrgentMode
              ? 'New or worsening breathlessness, coughing blood, one-sided calf swelling with breathlessness, or new palpitations need prompt clinical review. Escalate to emergency care if symptoms worsen.'
              : 'Chest pain or pressure, severe breathlessness at rest, blue/gray lips, fainting, confusion, or stroke signs require immediate emergency help.'}
          </Text>

          <View style={styles.callBox}>
            <Text style={styles.callRegion}>{emergencyInfo.regionLabel}</Text>
            <Text style={styles.callNumber} testID="emergency-number-text">
              {emergencyInfo.emergencyNumber}
            </Text>
            <Text style={styles.callFallback}>{emergencyInfo.fallbackGuidance}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={handleCallEmergency}
              style={styles.callBtn}
              testID="emergency-call-btn"
            >
              <Text style={styles.callBtnText}>{emergencyInfo.callActionLabel}</Text>
            </Pressable>
          </View>

          <View style={styles.checklist}>
            <Text style={styles.checklistTitle}>While waiting for help:</Text>
            <Text style={styles.checklistItem}>• Stop all movement immediately; sit or rest comfortably.</Text>
            <Text style={styles.checklistItem}>• Do not attempt to resume or test your stamina.</Text>
            <Text style={styles.checklistItem}>• All workout timers and guided sessions are disabled.</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void handleReturnToScreen()}
            style={styles.returnBtn}
            testID="emergency-reset-btn"
          >
            <Text style={styles.returnBtnText}>
              {isBlocked
                ? 'Not an emergency — re-take health & safety screen'
                : 'Not an emergency — go back'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  emergencySafe: {
    flex: 1,
    backgroundColor: COLORS.emergencyBg,
  },
  reviewSafe: {
    flex: 1,
    backgroundColor: COLORS.warningBg,
  },
  content: {
    padding: 20,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  emergencyCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.emergencyRed,
    backgroundColor: COLORS.surface,
    gap: 14,
  },
  emergencyBadge: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.emergencyRed,
  },
  emergencyTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.emergencyText,
    lineHeight: 28,
  },
  emergencyBody: {
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.text,
  },
  callBox: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: COLORS.emergencyBg,
    borderWidth: 1,
    borderColor: COLORS.emergencyRed,
    gap: 8,
  },
  callRegion: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.emergencyText,
  },
  callNumber: {
    fontSize: 32,
    fontWeight: '800',
    color: COLORS.emergencyRed,
  },
  callFallback: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.emergencyText,
  },
  callBtn: {
    minHeight: 50,
    borderRadius: 10,
    backgroundColor: COLORS.emergencyRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  callBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  checklist: {
    gap: 6,
    paddingTop: 4,
  },
  checklistTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  checklistItem: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  returnBtn: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    marginTop: 6,
  },
  returnBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  reviewCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.warningBorder,
    backgroundColor: COLORS.surface,
    gap: 14,
  },
  reviewBadge: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.warningText,
  },
  reviewTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
  },
  reviewBody: {
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.textSecondary,
  },
  reviewPrimaryBtn: {
    minHeight: 50,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  reviewPrimaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
});
