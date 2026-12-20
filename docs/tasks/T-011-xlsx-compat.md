# T-011 Open the Excel export/template in Excel and LibreOffice
**Goal:** Confirm `.xlsx` files written by `src/js/xlsx.js` open cleanly, and files saved by Excel/Google Sheets import.
**Context:** Writer/reader are tested in Node only (round trip + an Excel-style deflated file built in the test).
**Steps:** open the template in Excel, LibreOffice and Google Sheets; save as .xlsx from each and import it back.
**Acceptance:** no repair prompt; all rows import.
**Related:** `src/js/xlsx.js`, `tests/data.test.mjs`
