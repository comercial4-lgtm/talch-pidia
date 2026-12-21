/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { jsPDF } from 'jspdf';

if (typeof globalThis !== 'undefined') {
  (globalThis as any).__TALCHA_JSPDF__ = jsPDF;
  (globalThis as any).__TALCHA_VENDOR_JSPDF__ = { jsPDF, default: jsPDF };
}

export { jsPDF };
export default jsPDF;
