/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import CalendarioSazonalBlendsDashboard from '../components/CalendarioSazonalBlendsDashboard';
import SeasonalPushSchedulerCard from '../components/SeasonalPushSchedulerCard';
import FcmPushAlertsCard from '../components/FcmPushAlertsCard';
import BlendPushConfigSection from '../components/BlendPushConfigSection';

const mod = {
  CalendarioSazonalBlendsDashboard,
  SeasonalPushSchedulerCard,
  FcmPushAlertsCard,
  BlendPushConfigSection,
};

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TalchaDashboardCalendarMod = mod;
}

export default mod;
