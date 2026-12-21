/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import CalendarioSazonalBlendsDashboard from '../components/CalendarioSazonalBlendsDashboard';
import SeasonalPushSchedulerCard from '../components/SeasonalPushSchedulerCard';
import FcmPushAlertsCard from '../components/FcmPushAlertsCard';

const mod = {
  CalendarioSazonalBlendsDashboard,
  SeasonalPushSchedulerCard,
  FcmPushAlertsCard,
};

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TalchaDashboardCalendarMod = mod;
}

export default mod;
