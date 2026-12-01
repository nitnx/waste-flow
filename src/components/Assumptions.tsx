import { MATERIALS, MATERIAL_IDS, MODEL } from '../engine/recovery';
import { fmtNumber } from '../lib/format';

export function Assumptions() {
  return (
    <details className="card assumptions">
      <summary>
        <span>Model assumptions &amp; transparency</span>
        <small>Illustrative planning values — swap in site data in src/engine/recovery.ts</small>
      </summary>
      <div className="table-scroll">
        <table>
          <caption className="sr-only">Per-material model parameters</caption>
          <thead>
            <tr>
              <th scope="col">Stream</th>
              <th scope="col" className="num">MRF capture</th>
              <th scope="col" className="num">Contam. sens.</th>
              <th scope="col" className="num">Yield factor</th>
              <th scope="col" className="num">Displaced kg CO₂e/t</th>
              <th scope="col" className="num">Landfill kg CO₂e/t</th>
              <th scope="col" className="num">$/t product</th>
            </tr>
          </thead>
          <tbody>
            {MATERIAL_IDS.map((id) => {
              const m = MATERIALS[id];
              return (
                <tr key={id}>
                  <th scope="row">
                    {m.label}
                    <small className="note">{m.note}</small>
                  </th>
                  <td className="num">{(m.mrfCapture * 100).toFixed(0)}%</td>
                  <td className="num">{m.contaminationSensitivity.toFixed(2)}</td>
                  <td className="num">{m.yieldFactor ? m.yieldFactor.toFixed(2) : '—'}</td>
                  <td className="num">{m.displacementKg ? fmtNumber(m.displacementKg) : '—'}</td>
                  <td className="num">{fmtNumber(m.landfillKg)}</td>
                  <td className="num">{m.priceUsd ? fmtNumber(m.priceUsd) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="assume-list">
        <li>
          Contamination at the gate scales as <code>rate × sensitivity × {MODEL.sourceSepContaminationFactor}</code> for source-separated streams and{' '}
          <code>× {MODEL.mixedContaminationFactor}</code> for MRF-captured streams (capped at {MODEL.maxRejectRate * 100}%). Whatever slips through down-grades value by up to {MODEL.gradePenalty * 100}%.
        </li>
        <li>
          Anaerobic digestion: {MODEL.ad.kwhPerTonne} kWh/t exported at {MODEL.gridKgPerKwh} kg CO₂e/kWh, {MODEL.ad.digestateYield * 100}% digestate yield. Composting: {MODEL.compost.yield * 100}% compost yield, higher process emissions.
        </li>
        <li>
          Process emissions: {MODEL.mrfKgPerTonne} kg/t through the MRF, +{MODEL.separateCollectionKgPerTonne} kg/t for extra source-separated rounds. Landfill tip fee ${MODEL.landfillTipFeeUsdPerTonne}/t. 1 car-year = {MODEL.carKgPerYear / 1000} t CO₂e.
        </li>
        <li>This is a decision-support model, not a regulatory inventory. Factors sit inside public LCA ranges but are not site measurements.</li>
      </ul>
    </details>
  );
}
