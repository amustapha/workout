import { StyleSheet } from 'react-native';

export const COLORS = {
  bg: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#CBD5E1',
  borderSubtle: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  primary: '#1E3A8A',
  primarySoft: '#EFF6FF',
  primaryBorder: '#2563EB',
  successBg: '#ECFDF5',
  successBorder: '#059669',
  successText: '#065F46',
  warningBg: '#FFFBEB',
  warningBorder: '#D97706',
  warningText: '#92400E',
  /** Strictly reserved for emergency / urgent clinical hard-stop alerts. */
  emergencyRed: '#DC2626',
  emergencyBg: '#FEF2F2',
  emergencyText: '#7F1D1D',
} as const;

export const onboardingSharedStyles = StyleSheet.create({
  section: {
    gap: 14,
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  lead: {
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.textSecondary,
  },
  subHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 6,
  },
  helperText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textMuted,
  },
  cardGrid: {
    gap: 10,
  },
  card: {
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  cardSelected: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  cardTitleSelected: {
    color: COLORS.primary,
  },
  cardSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipSelected: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  chipTextSelected: {
    color: COLORS.primary,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    fontSize: 16,
    color: COLORS.text,
  },
  infoBanner: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surfaceMuted,
    gap: 4,
  },
  infoBannerText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
});
