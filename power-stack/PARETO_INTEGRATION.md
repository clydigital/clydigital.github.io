# PowerStack → Pareto canonical market reader

Pareto owns acquisition, market measurements and shared research. PowerStack owns private holdings, allocation and investment decisions. Bluebelly means the ChatGPT research/presenter workflow; the former hosted site is archival, not a dependency.

The owner-authenticated reader selects the existing Pareto dashboard singleton through existing RLS. No new API keys, grants, database writes or provider calls. Portfolio marking uses qualified unadjusted grouped completed closes; technical measurements retain their Twelve Data history basis. No substitution of chart marks, FX/CFD prices or proxies into cash-equity marks. Exact instrument/currency match only. Older canonical snapshots cannot override a newer independently dated fallback. Independent price collectors remain as transitional coverage for instruments outside Pareto. Offline copies omit the newly loaded Pareto data; owner access is required to reload.

Acceptance: CI, authenticated browser read, production revision/source comparison, fallback and sign-out tests. Expand Pareto coverage before retiring the independent PowerStack collector. Archived research is retained. No legacy website deployment or retirement in this change.
