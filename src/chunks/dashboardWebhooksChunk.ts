/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import SupplierWebhooksCard from '../components/SupplierWebhooksCard';
import SeasonalRestockWebhookPanel from '../components/SeasonalRestockWebhookPanel';
import WebhookRestockDiagnosticsPanel from '../components/WebhookRestockDiagnosticsPanel';
import WebhookPayloadSimulatorPanel from '../components/WebhookPayloadSimulatorPanel';
import AutomationSchedulerPanel from '../components/AutomationSchedulerPanel';

const mod = {
  SupplierWebhooksCard,
  SeasonalRestockWebhookPanel,
  WebhookRestockDiagnosticsPanel,
  WebhookPayloadSimulatorPanel,
  AutomationSchedulerPanel,
};

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TalchaDashboardWebhooksMod = mod;
}

export default mod;
