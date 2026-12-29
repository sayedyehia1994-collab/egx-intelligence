export const HARD_LISTING_STATUS_CLASSIFICATIONS = new Set([
  "reported_final_delisting",
  "inactive_market_mandatory_delisting_process"
]);

export function overlapsHardListingStatus(ticker, fromDate, toDate, events = []) {
  if (!ticker || !fromDate || !toDate) return false;
  return (events || []).some(event => {
    if (event?.ticker !== ticker || !HARD_LISTING_STATUS_CLASSIFICATIONS.has(event.classification) || !event.from) return false;
    if (event.classification === "reported_final_delisting") {
      // A final delisting is open-ended; never re-admit later OTC bars merely because
      // the research snapshot's recorded "to" date has expired.
      return toDate >= event.from;
    }
    return Boolean(event.to && fromDate <= event.to && toDate >= event.from);
  });
}

export function filterSignalsByHardListingStatus(bars, signals, ticker, events = [], {
  lookbackBars = 200,
  maxForwardBars = 6
} = {}) {
  const kept = [], excluded = [];
  for (const signal of signals || []) {
    const startIndex = Math.max(0, signal.index - lookbackBars);
    const endIndex = Math.min(bars.length - 1, signal.index + maxForwardBars);
    const fromDate = bars[startIndex]?.date;
    const toDate = bars[endIndex]?.date;
    if (overlapsHardListingStatus(ticker, fromDate, toDate, events)) excluded.push(signal);
    else kept.push(signal);
  }
  return { kept, excluded };
}
