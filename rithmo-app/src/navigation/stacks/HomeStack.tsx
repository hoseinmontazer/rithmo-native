import { navTitle } from '@i18n';
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '@navigation/types';
import { useTheme } from '@hooks/useTheme';
import HomeScreen from '@screens/home/HomeScreen';
import PartnerHomeScreen from '@screens/home/PartnerHomeScreen';
import InsightDetailScreen from '@screens/home/InsightDetailScreen';
import KnowledgeDetailScreen from '@screens/home/KnowledgeDetailScreen';
import PartnerGuideScreen from '@screens/home/PartnerGuideScreen';
import AskRithmoScreen from '@screens/insights/AskRithmoScreen';
import { guideSectionTitle } from '@screens/home/partnerGuideContent';
import { useRole } from '@hooks/useRole';
import NotificationsScreen from '@screens/notifications/NotificationsScreen';
import MedicationsScreen from '@screens/wellness/MedicationsScreen';

const Stack = createNativeStackNavigator<HomeStackParamList>();

export function HomeStack() {
  const { colors } = useTheme();
  // The partner gets a different product, not a filtered copy of hers —
  // support context and suggestions instead of her own tracking surface.
  // This is presentation only; the data boundary is enforced server-side
  // by /api/intelligence/partner/today/ and PartnerShareSettings.
  const { isPartner } = useRole();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primaryDark,
        headerTitleStyle: { color: colors.textPrimary, fontWeight: '800' },
        headerShadowVisible: false,
        contentStyle: { flex: 1, backgroundColor: colors.background },
      }}
    >
      <Stack.Screen
        name="Home"
        component={isPartner ? PartnerHomeScreen : HomeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: navTitle('Notifications') }}
      />
      {/* Owner-only by construction — see the HomeStackParamList comment.
          isPartner's screen above (PartnerHomeScreen) has no button or tap
          target that navigates here, so a partner-role user has no route
          to it even though it is technically registered on this stack. */}
      <Stack.Screen
        name="InsightDetail"
        component={InsightDetailScreen}
        options={{ title: 'چیزی که درباره تو یاد گرفته‌ام' }}
      />
      <Stack.Screen
        name="KnowledgeDetail"
        component={KnowledgeDetailScreen}
        options={{ title: navTitle('KnowledgeDetail') }}
      />
      {/* Partner Guide: static content, no owner data, no endpoint. The
          title follows the section so the header says where you are. */}
      <Stack.Screen
        name="PartnerGuide"
        component={PartnerGuideScreen}
        options={({ route }) => ({ title: guideSectionTitle(route.params?.section) })}
      />
      {/* Partner Ask Rithmo: reaches the same AskRithmoScreen in partner mode;
          the backend enforces partner role & PartnerShareSettings (DEC-007). */}
      <Stack.Screen
        name="PartnerAskRithmo"
        component={AskRithmoScreen}
        options={{ title: navTitle('PartnerAskRithmo') }}
      />
      {/* My medications, for both roles: each user's own records only. The
          Home card, the Profile row and the reminder push all land here. */}
      <Stack.Screen
        name="Medications"
        component={MedicationsScreen}
        options={{ title: navTitle('Medications') }}
      />
    </Stack.Navigator>
  );
}
