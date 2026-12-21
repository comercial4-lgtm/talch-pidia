/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import GraficoEconomiaAnualDashboard from '../components/GraficoEconomiaAnualDashboard';
import TendenciaVendasEstabelecimentosChart from '../components/TendenciaVendasEstabelecimentosChart';
import ProjecaoLucroCustoOperacionalChart from '../components/ProjecaoLucroCustoOperacionalChart';
import ProporcaoChasLucrativosChart from '../components/ProporcaoChasLucrativosChart';

const mod = {
  GraficoEconomiaAnualDashboard,
  TendenciaVendasEstabelecimentosChart,
  ProjecaoLucroCustoOperacionalChart,
  ProporcaoChasLucrativosChart,
};

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TalchaDashboardAnalyticsMod = mod;
}

export default mod;
