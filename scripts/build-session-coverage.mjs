function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y,m,d]=value.split("-").map(Number);
  if (y<1||m<1||m>12) return false;
  const leap=y%4===0&&(y%100!==0||y%400===0);
  return d>=1&&d<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
}
function validOfficialEvidence(e) {
  if (!e || e.verified !== true || typeof e.sourceUrl !== "string" ||
      !/^[a-f0-9]{64}$/i.test(e.captureSha256 || "") ||
      !Number.isInteger(e.byteLength) || e.byteLength<=0) return false;
  try {
    const u=new URL(e.sourceUrl);
    return u.protocol==="https:" && ["egx.com.eg","www.egx.com.eg","beta.egx.com.eg"].includes(u.hostname) &&
      !u.username && !u.password && !u.port;
  } catch { return false; }
}
function validBar(bar, sessionDate) {
  if (!bar || bar.date!==sessionDate) return false;
  const v=[bar.open,bar.high,bar.low,bar.close,bar.volume];
  return v.every(Number.isFinite) && [bar.open,bar.high,bar.low,bar.close].every(x=>x>0) &&
    Number.isSafeInteger(bar.volume) && bar.volume>=0 &&
    bar.high>=Math.max(bar.open,bar.close,bar.low) &&
    bar.low<=Math.min(bar.open,bar.close,bar.high);
}

/**
 * Reconcile one session against an independently verified, effective-dated EGX
 * universe. This is a coverage diagnostic only: it does not grant data rights,
 * admit a market batch, or infer halt/no-trade from an absent bar.
 */
export function buildSessionCoverage({sessionDate,universe, bars=[], noTradeEvidence=[]}) {
  if (!validDate(sessionDate)) throw new TypeError("sessionDate must be a real YYYY-MM-DD date");
  if (!universe || universe.sessionDate!==sessionDate || !Array.isArray(universe.instruments) || !universe.instruments.length)
    throw new TypeError("universe must contain instruments for the exact requested session");
  const universeEvidenceVerified=validOfficialEvidence(universe.evidence);
  const ids=new Set();
  const universeById=new Map();
  for (const item of universe.instruments) {
    if (!item || typeof item.instrumentId!=="string" || !item.instrumentId.trim())
      throw new TypeError("every universe row requires a canonical instrumentId");
    if (ids.has(item.instrumentId)) throw new TypeError("duplicate canonical instrumentId in session universe: "+item.instrumentId);
    ids.add(item.instrumentId);
    universeById.set(item.instrumentId,item);
    if (!["active","suspended","not_yet_listed","delisted"].includes(item.status))
      throw new TypeError("unsupported point-in-time universe status for "+item.instrumentId);
    if (item.status!=="active" && (typeof item.statusEvidenceId!=="string" || !item.statusEvidenceId.trim()))
      throw new TypeError("non-active status requires an explicit statusEvidenceId: "+item.instrumentId);
  }
  const byId=new Map();
  for (const bar of bars) {
    if (!ids.has(bar?.instrumentId)) throw new TypeError("price bar references an instrument outside the session universe");
    if (byId.has(bar.instrumentId)) throw new TypeError("duplicate price bar for instrument and session: "+bar.instrumentId);
    const universeRow=universeById.get(bar.instrumentId);
    if (universeRow.status!=="active") throw new TypeError("price bar conflicts with non-active point-in-time universe status for "+bar.instrumentId);
    if (!validBar(bar,sessionDate)) throw new TypeError("invalid OHLCV bar for "+bar.instrumentId);
    byId.set(bar.instrumentId,bar);
  }
  const noTrade=new Map();
  for (const item of noTradeEvidence) {
    if (!ids.has(item?.instrumentId) || item.sessionDate!==sessionDate ||
        typeof item.evidenceId!=="string" || !item.evidenceId.trim())
      throw new TypeError("no-trade/halt classification requires matching instrument, session and evidenceId");
    const universeRow=universeById.get(item.instrumentId);
    if (universeRow.status!=="active") throw new TypeError("no-trade evidence conflicts with non-active point-in-time universe status for "+item.instrumentId);
    if (byId.has(item.instrumentId)) throw new TypeError("no-trade evidence conflicts with an admitted price bar for "+item.instrumentId);
    if (noTrade.has(item.instrumentId)) throw new TypeError("duplicate no-trade evidence for "+item.instrumentId);
    noTrade.set(item.instrumentId,item);
  }
  const records=universe.instruments.map(item=>{
    let status;
    if (item.status!=="active") status=item.status;
    else if (byId.has(item.instrumentId)) status="valid_bar";
    else if (noTrade.has(item.instrumentId)) status="evidenced_no_trade_or_halt";
    else status="provider_missing";
    return {instrumentId:item.instrumentId,status,
      evidenceId:item.status!=="active" ? item.statusEvidenceId : (status==="evidenced_no_trade_or_halt" ? noTrade.get(item.instrumentId).evidenceId : null)};
  });
  const counts={valid_bar:0,evidenced_no_trade_or_halt:0,provider_missing:0,
    suspended:0,not_yet_listed:0,delisted:0};
  for (const record of records) counts[record.status]++;
  const count=status=>counts[status]; 
  const eligible=counts.valid_bar+counts.evidenced_no_trade_or_halt+counts.provider_missing;
  const valid=counts.valid_bar;
  const evidencedNoTrade=counts.evidenced_no_trade_or_halt;
  const missing=counts.provider_missing;
  const accounted=valid+evidencedNoTrade;
  const excluded=counts.suspended+counts.not_yet_listed+counts.delisted;
  const result={
    schemaVersion:"1.0.0",sessionDate,
    status:"PROVISIONAL_NOT_ADMITTED",
    universeEvidenceVerificationClaimed:universeEvidenceVerified,
    universeCount:records.length,
    eligibleInstrumentCount:eligible,
    excludedInstrumentCount:excluded,
    validBarCount:valid,
    evidencedNoTradeOrHaltCount:evidencedNoTrade,
    providerMissingCount:missing,
    accountedActiveInstrumentCount:accounted,
    unresolvedActiveInstrumentCount:missing,
    barCoverageOfActiveUniverse:eligible ? valid/eligible : null,
    sessionClassificationCoverageOfActiveUniverse:eligible ? accounted/eligible : null,
    suspendedCount:count("suspended"),
    notYetListedCount:count("not_yet_listed"),
    delistedCount:count("delisted"),
    // Backward-compatible alias: this is bar coverage, not session classification coverage.
    priceCoverage:eligible ? valid/eligible : null,
    records,
    limitations:[]
  };
  result.limitations.push(universeEvidenceVerified
    ? "The supplied verified flag is an external claim; this evaluator does not re-hash retained universe bytes. Counts remain provisional and cannot support a full-universe claim."
    : "The EGX universe snapshot has not passed retained-original-byte verification; counts are provisional and cannot support a full-universe claim.");
  result.limitations.push("A missing price bar is provider_missing, never zero volume, no-trade, or a halt without separate session-specific evidence.");
  result.limitations.push("No-trade and non-active status evidence IDs are opaque references only; this evaluator does not resolve, authenticate, or verify the referenced evidence artifacts.");
  result.limitations.push("This report does not evaluate source permissions or market-data admission.");
  return result;
}
