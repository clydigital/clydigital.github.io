import test from "node:test";
import assert from "node:assert/strict";
import {validateCoverageSummary} from "../market-coverage-summary.mjs";
const now=new Date("2026-11-29T19:00:00Z");
const fixture={contractVersion:"bluebelly-equity-coverage-summary/1",source:"Bluebelly public market monitor",generatedAt:"2026-11-29T18:55:00Z",monitorUpdatedAt:"2026-11-29T18:50:00Z",coverage:{tracked:4,sourceDated:3,unavailable:1,US:3,EU:1,ASIA:0},sessionDates:{"2026-11-27":2,"2026-11-25":1,unavailable:1},quality:{expectedUsSession:"2026-11-27",latestUs:1,behindUs:1,unavailableUs:1,datedLocal:1}};
test("valid counts are accepted while historical and malformed summaries fail closed",()=>{
 assert.equal(validateCoverageSummary(fixture,now),fixture);
 assert.equal(validateCoverageSummary({...fixture,generatedAt:"2026-11-25T18:55:00Z"},now),null);
 assert.equal(validateCoverageSummary({...fixture,sessionDates:{"2026-11-27":4}},now),null);
 assert.equal(validateCoverageSummary({...fixture,quality:{...fixture.quality,latestUs:3}},now),null);
 assert.equal(validateCoverageSummary({...fixture,monitorUpdatedAt:null},now),null);
 assert.equal(validateCoverageSummary({...fixture,contractVersion:"bluebelly-equity-coverage/1"},now),null);
});
