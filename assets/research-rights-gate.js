/* Fail-closed UI eligibility checks for source-derived research displays. */
(function(root){
  "use strict";
  function evidenceComplete(approval){
    return !!approval &&
      typeof approval.evidenceUrl==="string" && approval.evidenceUrl.startsWith("https://") &&
      typeof approval.evidenceDocumentPath==="string" && approval.evidenceDocumentPath.length>0 &&
      /^[a-f0-9]{64}$/i.test(approval.evidenceSha256||"") &&
      typeof approval.reviewer==="string" && approval.reviewer.length>0 &&
      typeof approval.reviewedAt==="string" && !Number.isNaN(Date.parse(approval.reviewedAt)) &&
      typeof approval.scope==="string" && approval.scope.length>0 &&
      Array.isArray(approval.uses);
  }
  function sourceUseApproved(registry,sourceId,uses){
    const source=(registry?.sources||[]).find(item=>item.id===sourceId);
    if(!source||!evidenceComplete(source.approval))return false;
    if(uses.some(use=>source.uses?.[use]==="prohibited"))return false;
    return uses.every(use=>source.uses?.[use]==="approved"&&source.approval.uses.includes(use));
  }
  function issuerFinancialDisplayApproved(registry){
    return sourceUseApproved(registry,"issuer_ir",["store","process","display"]);
  }
  function historicalTechnicalDisplayApproved(registry){
    const required=["collect","store","process","display","redistribute"];
    return sourceUseApproved(registry,"mubasher",required) &&
      sourceUseApproved(registry,"tradingview_market_data",required);
  }
  root.EGXResearchRightsGate={sourceUseApproved,issuerFinancialDisplayApproved,historicalTechnicalDisplayApproved};
})(typeof window!=="undefined"?window:globalThis);
