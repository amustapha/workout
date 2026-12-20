import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AppText, Banner, Button, Icon } from '../src/components/ui';
import { CONTENT_MAX_WIDTH, useTheme, useThemedStyles, type Theme } from '../src/theme';
import { getLocalizedEmergencyGuidance, isSafetyBlockedState } from '../src/engine';
import { useWorkoutStore } from '../src/state/workout-store';

export default function EmergencyScreen() {
  const router = useRouter();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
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

  const contentBottomPadding = t.space.xl + Math.max(insets.bottom, 0);

  if (isReviewMode) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.warningSoft }]} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: contentBottomPadding }]}>
          <View style={[styles.card, { borderColor: t.colors.warningBorder }]} testID="offline-review-screen">
            <View style={[styles.badgeIcon, { backgroundColor: t.colors.warningSoft }]}>
              <Icon name="shield" size={30} color={t.colors.warning} />
            </View>
            <AppText variant="eyebrow" color="warning">
              Medical review recommended
            </AppText>
            <AppText variant="title">Guided workouts are paused for your safety</AppText>
            <AppText color="textSecondary">
              Symptoms such as breathlessness at rest, while dressing, or on a slow flat walk, unexplained dizziness, exertional chest discomfort, or ankle swelling should be evaluated by a clinician before starting guided workouts or fitness tests.
            </AppText>
            <AppText color="textSecondary">
              Zero workout timers are running. Once a clinician has assessed and cleared you for exercise, you can unlock your personalized plan below.
            </AppText>

            <Button
              label={busy ? 'Updating…' : "I've been cleared by a clinician"}
              icon="check"
              variant="indigo"
              size="lg"
              disabled={busy}
              onPress={() => void handleClinicianCleared()}
              testID="offline-clinician-cleared-btn"
            />
            <Button
              label="Re-take health & safety screen"
              icon="restart"
              variant="outline"
              disabled={busy}
              onPress={() => void handleReturnToScreen()}
              testID="offline-retake-screen-btn"
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.emergencySoft }]} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: contentBottomPadding }]}>
        <View style={[styles.card, { borderColor: t.colors.emergency }]} testID="offline-emergency-screen">
          <AppText variant="eyebrow" style={{ color: t.colors.emergencyText }}>
            {isUrgentMode ? 'Urgent clinical stop' : 'Emergency hard stop · works offline'}
          </AppText>
          <AppText variant="title" style={{ color: t.colors.emergencyText }}>
            {isUrgentMode
              ? 'Stop exercising and seek urgent medical assessment'
              : 'Stop immediately and seek emergency medical care'}
          </AppText>
          <AppText>
            {isUrgentMode
              ? 'New or worsening breathlessness, coughing blood, one-sided calf swelling with breathlessness, or new palpitations need prompt clinical review. Escalate to emergency care if symptoms worsen.'
              : 'Chest pain or pressure, severe breathlessness at rest, blue/gray lips, fainting, confusion, or stroke signs require immediate emergency help.'}
          </AppText>

          <View style={[styles.callBox, { borderColor: t.colors.emergency, backgroundColor: t.colors.emergencySoft }]}>
            <AppText variant="label" style={{ color: t.colors.emergencyText }}>
              {emergencyInfo.regionLabel}
            </AppText>
            <AppText variant="display" style={[styles.callNumber, { color: t.colors.emergencyText }]} testID="emergency-number-text">
              {emergencyInfo.emergencyNumber}
            </AppText>
            <AppText variant="small" style={{ color: t.colors.emergencyText }}>
              {emergencyInfo.fallbackGuidance}
            </AppText>
            <Button
              label={emergencyInfo.callActionLabel}
              icon="phone"
              variant="danger"
              size="lg"
              haptic="heavy"
              onPress={handleCallEmergency}
              testID="emergency-call-btn"
            />
          </View>

          <Banner
            tone="info"
            title="While waiting for help"
            lines={[
              'Stop all movement immediately; sit or rest comfortably.',
              'Do not attempt to resume or test your stamina.',
              'All workout timers and guided sessions are disabled.',
            ]}
          />

          <Button
            label={isBlocked ? 'Not an emergency — re-take health & safety screen' : 'Not an emergency — go back'}
            variant="outline"
            disabled={busy}
            onPress={() => void handleReturnToScreen()}
            testID="emergency-reset-btn"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1 },
    content: { padding: t.space.xl, maxWidth: CONTENT_MAX_WIDTH, width: '100%', alignSelf: 'center' },
    card: {
      padding: t.space.xl,
      borderRadius: t.radii.xl,
      borderWidth: 2,
      backgroundColor: t.colors.surface,
      gap: 14,
    },
    badgeIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    callBox: { padding: 16, borderRadius: t.radii.lg, borderWidth: 1.5, gap: 8 },
    callNumber: { fontSize: 40, lineHeight: 46 },
  });
