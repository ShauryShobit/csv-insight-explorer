# Architecture

```mermaid
flowchart LR
  File --> Decode --> DB[DuckDB-WASM in a Web Worker]
  DB --> Profile --> Findings
  DB --> Charts
  DB --> SQL[SQL box]
  Profile --> Export
```

React and TypeScript draw the UI, Zustand holds load state, ECharts draws charts. There is no server.
