# Input & Business Validation Rules

All untrusted client inputs (params, query, body, multipart files) are validated server-side before reaching services.

1. **Auth:**
   - `email`: required, trimmed, lowercased, valid email format, max 254 chars.
   - `password`: required string, min 6 chars on login, max 128 chars.
2. **Analytics Query Filters:**
   - `periodId`: enum `['fy26_ytd', 'q4_2026', 'q3_2026', 'nov_2026', 'empty_jan_2025']`, defaults to `'fy26_ytd'`.
   - `department`: optional string, max 100 chars; must match tenant department, `'All'`, or `'Unclassified'`.
   - `comparePrior`: optional boolean string `'true'|'false'`.
   - `status` (employees): enum `['All', 'Active', 'Probation', 'On Notice', 'Exited']`.
   - `search`: optional string, max 100 chars (escaped before regex/substring matching).
3. **Data Import (`POST /api/v1/imports`):**
   - `datasetType`: enum `['Employee Master', 'Attendance Log', 'Performance Cycle', 'Compensation Sheet']`.
   - File extension must be `.csv` or `.xlsx`; max file size `15 * 1024 * 1024` bytes (`15 MB`).
   - CSV headers must include required columns (`employee_code`, `name`, `department` for Employee Master); empty CSVs (< 2 lines) rejected.
   - Duplicate `employee_code` within file flagged as `duplicate`; missing `employee_code` or invalid `join_date` (`YYYY-MM-DD` / valid date) flagged as `error`; blank `department` flagged as `warning` (`Unclassified`).
4. **Reports & Exports:**
   - `module`: enum `['dashboard', 'employees', 'attendance', 'performance', 'attrition', 'salary']`.
   - `format`: enum `['CSV', 'XLSX', 'PDF']`.
   - `presetName`: required trimmed string, 2–100 chars.
5. **User Administration:**
   - `role`: enum `['HR Manager', 'CEO / Management', 'Department Manager', 'HR Analyst', 'Workspace Admin']`.
   - `departmentScope`: required valid tenant department when `role === 'Department Manager'`; forced `null` otherwise.
   - `salaryDetailLevel`: `'none'` when `!hasSalaryPermission`, `'aggregate'` for `CEO / Management` (unless overridden safely), `'detailed'` otherwise.
6. **Workspace Settings:**
   - `sessionTimeoutMins`: enum `[15, 30, 60]`.
   - `partialImportPolicy`: enum `['accept-valid', 'quarantine']`.
   - `suppressionMinGroup`: enum `[5, 10]`.
7. **Support Tickets:**
   - `subject`: required trimmed string, 3–160 chars.
   - `module`: required non-empty string, max 80 chars.
   - `description`: required trimmed string, 5–2000 chars.
