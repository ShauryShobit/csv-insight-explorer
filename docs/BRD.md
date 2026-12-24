# Business requirements (draft)

Written from the project spec and the built tool. Interviews are not yet done.

## Problem

The first hour with a new dataset goes on the same checks. Files may be private, so they stay on the device.

## Personas (assumed, to be validated)

1. Data analyst checking an export before reporting.
2. Student exploring a public dataset.
3. Small-business owner with a spreadsheet and no SQL.

## Requirements and acceptance criteria

| ID  | Requirement            | Accepted when                                |
| --- | ---------------------- | -------------------------------------------- |
| R1  | Load CSV, TSV or TXT   | Row and column counts match the file         |
| R2  | Reject unusable files  | Empty or wrong type shows a plain message    |
| R3  | Profile each column    | Numbers match independent SQL                |
| R4  | Flag quality issues    | Each row-level finding has an evidence query |
| R5  | Never guess dates      | dd/mm and mm/dd stay text                    |
| R6  | Charts and correlation | -1 "no data" codes are left out and stated   |
| R7  | Read-only SQL          | Writes and network access are refused        |
| R8  | Export                 | CSV cells cannot run as formulas             |
| R9  | Privacy                | No request carries file content              |
| R10 | Cancel long work       | Load and query can be stopped                |

## Out of scope

Accounts, storing data, forecasting, AI-written insights.
