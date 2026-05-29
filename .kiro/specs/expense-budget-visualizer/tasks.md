# Implementation Plan: Expense & Budget Visualizer

## Overview

Implement a fully client-side SPA using plain HTML5, CSS3, and vanilla JavaScript (ES8). The app follows an MVC-lite architecture with five logical modules inside a single `js/app.js` file: `StorageAPI`, `Validator`, `AppState`, `Renderer`, and `Controller`. Chart.js is loaded via CDN. All data is persisted to `localStorage` using a write-before-UI-update pattern.

## Tasks

- [x] 1. Set up project file structure and HTML skeleton
  - Create `index.html` with semantic markup: balance display section, `Input_Form` (name text field, amount number field, category dropdown, submit button), transaction list container, chart `<canvas>`, empty-state placeholder, and error/warning banner element
  - Add `<script>` tag for Chart.js CDN and `<script src="js/app.js">` (deferred)
  - Create `css/style.css` with a `<link>` in `index.html`
  - Create `js/app.js` as an empty file with module section comments
  - Ensure all asset paths are relative so the app opens via `file://`
  - _Requirements: 9.1, 9.2, 9.3_

- [x] 2. Implement `StorageAPI` module
  - [x] 2.1 Implement `StorageAPI.isAvailable`, `StorageAPI.load`, and `StorageAPI.save`
    - `isAvailable`: attempt a test write/read/delete in a `try/catch`; return boolean
    - `load`: read `"ebv_transactions"` key, `JSON.parse`, return array or throw on failure
    - `save`: `JSON.stringify` and `localStorage.setItem`; throw `QuotaExceededError` / `DOMException` to caller
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

- [x] 3. Implement `Validator` module
  - [x] 3.1 Implement `Validator.validateName`, `Validator.validateAmount`, `Validator.validateCategory`, and `Validator.validateForm`
    - `validateName`: reject empty/whitespace-only strings and strings longer than 100 chars; return `null` on success or error string
    - `validateAmount`: reject non-numeric, values outside `[0.01, 999999999.99]`, and values with more than 2 decimal places
    - `validateCategory`: accept only `'Food'`, `'Transport'`, `'Fun'`
    - `validateForm`: call all three validators; return `Record<string, string>` (empty = valid)
    - _Requirements: 1.3, 1.4_

- [x] 4. Implement `AppState` module
  - [x] 4.1 Implement `AppState.transactions`, `AppState.add`, `AppState.remove`, `AppState.getBalance`, and `AppState.getCategoryTotals`
    - `add`: prepend transaction to `transactions` array (newest-first)
    - `remove`: filter out transaction by `id`
    - `getBalance`: sum all `amount` values; return `0` for empty list
    - `getCategoryTotals`: reduce transactions into `{ Food, Transport, Fun }` totals
    - _Requirements: 2.3, 3.2, 3.4, 4.1, 4.2, 4.3, 4.4, 5.1_

  - [ ]* 4.2 Write property test for balance equals sum of amounts
    - **Property 2: Balance equals sum of transaction amounts**
    - Use `fc.array(arbitraryTransaction())` to generate lists; assert `AppState.getBalance()` equals `amounts.reduce((s, t) => s + t.amount, 0)`
    - Tag: `// Feature: expense-budget-visualizer, Property 2: Balance equals sum of transaction amounts`
    - Minimum 100 iterations
    - **Validates: Requirements 4.1, 4.2, 4.3, 4.4**

  - [ ]* 4.3 Write property test for delete removes exactly the targeted transaction
    - **Property 5: Delete removes exactly the targeted transaction**
    - Use `fc.array(arbitraryTransaction(), { minLength: 1 })` and pick a random ID from the list; call `AppState.remove(id)`; assert the removed entry is gone and all others are unchanged
    - Tag: `// Feature: expense-budget-visualizer, Property 5: Delete removes exactly the targeted transaction`
    - Minimum 100 iterations
    - **Validates: Requirements 3.2, 3.4**

  - [ ]* 4.4 Write property test for category totals sum equals total balance
    - **Property 6: Category totals sum equals total balance**
    - Use `fc.array(arbitraryTransaction())` to generate lists; assert `Object.values(getCategoryTotals()).reduce((s, v) => s + v, 0)` equals `getBalance()`
    - Tag: `// Feature: expense-budget-visualizer, Property 6: Category totals sum equals total balance`
    - Minimum 100 iterations
    - **Validates: Requirements 5.1, 3.4**

- [x] 5. Checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement `formatBalance` utility and balance display
  - [x] 6.1 Implement `formatBalance(amount)` function
    - Positive: `"$12.50"`, negative: `"-$5.00"`, zero: `"$0.00"`
    - Use `Math.abs` and `toFixed(2)` to produce exactly two decimal places
    - _Requirements: 4.1, 4.4, 4.5_

  - [ ]* 6.2 Write property test for balance format
    - **Property 7: Balance format is always a valid currency string**
    - Use `fc.float({ min: -1e9, max: 1e9 })` to generate arbitrary numbers; assert result matches `/^-?\$\d+\.\d{2}$/`
    - Tag: `// Feature: expense-budget-visualizer, Property 7: Balance format is always a valid currency string`
    - Minimum 100 iterations
    - **Validates: Requirements 4.1, 4.4, 4.5**

- [x] 7. Implement `Renderer` module
  - [x] 7.1 Implement `Renderer.renderList` and `Renderer.renderEmptyState`
    - `renderList`: clear the list container and re-render all transactions; each item shows name, `$X.XX` amount, category label, and a delete button with `data-id` attribute
    - `renderEmptyState`: show/hide the empty-state placeholder based on whether the list is empty
    - _Requirements: 2.1, 2.2, 2.4, 3.1_

  - [ ]* 7.2 Write property test for rendered entries containing all required fields
    - **Property 8: Rendered transaction entries contain all required fields and controls**
    - Use `fc.array(arbitraryTransaction(), { minLength: 1 })` to generate lists; call `Renderer.renderList`; assert each rendered `<li>` contains name text, `$X.XX` amount, category label, and a delete button
    - Tag: `// Feature: expense-budget-visualizer, Property 8: Rendered transaction entries contain all required fields and controls`
    - Minimum 100 iterations
    - **Validates: Requirements 2.1, 3.1**

  - [x] 7.3 Implement `Renderer.renderBalance`
    - Update the balance DOM element with the formatted currency string from `formatBalance`
    - _Requirements: 4.1, 4.4, 4.5_

  - [x] 7.4 Implement `Renderer.showFieldError`, `Renderer.clearFieldErrors`, `Renderer.showBanner`, and `Renderer.clearBanner`
    - `showFieldError`: insert inline error text adjacent to the named field
    - `clearFieldErrors`: remove all inline error elements
    - `showBanner`: show the non-blocking banner with `type` class (`error` or `warning`)
    - `clearBanner`: hide/clear the banner
    - _Requirements: 1.3, 1.4, 6.2, 6.4, 6.6, 7.3_

- [x] 8. Implement Chart.js integration (`initChart` and `updateChart`)
  - [x] 8.1 Implement `initChart` and `updateChart` using a single mutated Chart.js instance
    - `initChart`: create a `Chart` instance on the `<canvas>` element with type `'pie'`, `CATEGORY_COLORS`, and legend enabled; store in `chartInstance`
    - `updateChart`: update `chartInstance.data` labels and datasets in-place, then call `chartInstance.update()` to avoid canvas flicker
    - Handle Chart.js CDN failure: if `window.Chart` is undefined, hide the canvas and show a "Chart unavailable" fallback message
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

  - [x] 8.2 Implement `Renderer.renderChart` to delegate to `updateChart`
    - Pass `categoryTotals` from `AppState.getCategoryTotals()` to `updateChart`
    - Show empty-state text in the chart area when all totals are zero
    - _Requirements: 5.1, 5.4, 5.5_

- [x] 9. Implement `Controller` module and wire everything together
  - [x] 9.1 Implement `Controller.init`
    - On `DOMContentLoaded`: call `StorageAPI.isAvailable()`; if unavailable show permanent warning banner
    - Call `StorageAPI.load()`; on parse/read failure initialize `AppState.transactions = []` and show warning banner
    - Populate `AppState` from loaded data, then call `Renderer.renderList`, `Renderer.renderBalance`, `initChart`, and `Renderer.renderChart`
    - _Requirements: 6.5, 6.6, 7.3_

  - [ ]* 9.2 Write property test for newest-first ordering on load
    - **Property 9: Transactions loaded from storage are ordered newest-first**
    - Use `fc.array(arbitraryTransaction(), { minLength: 2 })` with distinct timestamps; write to `localStorage`, call `Controller.init()`, then assert the DOM list order matches descending timestamp order
    - Tag: `// Feature: expense-budget-visualizer, Property 9: Transactions loaded from storage are ordered newest-first`
    - Minimum 100 iterations
    - **Validates: Requirements 2.3**

  - [x] 9.3 Implement `Controller.handleAddTransaction`
    - Prevent default form submission; read field values; call `Validator.validateForm`
    - On validation failure: call `Renderer.showFieldError` for each invalid field; return
    - On validation success: generate UUID (`crypto.randomUUID` with fallback), build `Transaction` object, call `StorageAPI.save`
    - On save failure: call `Renderer.showBanner(error)`; do NOT mutate `AppState` or update DOM
    - On save success: call `AppState.add`, then `Renderer.renderList`, `Renderer.renderBalance`, `Renderer.renderChart`, `Renderer.renderEmptyState`, `Renderer.clearFieldErrors`; reset form
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 4.2, 5.2, 6.1, 6.2_

  - [x] 9.4 Implement `Controller.handleDeleteTransaction` with event delegation
    - Attach a single click listener to the list container; check `event.target` for `data-id` attribute
    - Build updated list by filtering out the target ID; call `StorageAPI.save` with the new list
    - On save failure: call `Renderer.showBanner(error)`; do NOT mutate `AppState` or update DOM
    - On save success: call `AppState.remove(id)`, then `Renderer.renderList`, `Renderer.renderBalance`, `Renderer.renderChart`, `Renderer.renderEmptyState`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 4.3, 5.3, 6.3, 6.4_

- [x] 10. Implement CSS styling
  - [x] 10.1 Write `css/style.css` with layout, form, list, balance, chart, banner, and empty-state styles
    - Balance section at top of page, prominently styled
    - Scrollable transaction list container
    - Inline field error styles adjacent to form fields
    - Non-blocking banner styles (error = red, warning = yellow) that do not block interaction
    - Empty-state placeholder text style
    - Responsive layout that avoids overlapping elements across Chrome, Firefox, Edge, and Safari
    - _Requirements: 2.2, 4.1, 7.1_

- [ ] 11. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- The write-before-UI-update pattern is enforced in tasks 9.3 and 9.4: `StorageAPI.save` is always called before `AppState` mutation or DOM update
- Property tests use **fast-check** with a minimum of 100 iterations per property
- The `arbitraryTransaction()` generator should produce objects matching the `Transaction` typedef: `{ id: string, name: string (1–100 chars), amount: number ([0.01, 999999999.99], ≤2 dp), category: 'Food'|'Transport'|'Fun', timestamp: number }`
- Chart.js is the only external dependency, loaded via CDN; all other code is vanilla ES8

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "4.1", "6.1"] },
    { "id": 2, "tasks": ["2.2", "3.2", "3.3", "4.2", "4.3", "4.4", "6.2", "7.1", "7.3", "7.4", "8.1"] },
    { "id": 3, "tasks": ["7.2", "8.2", "9.1"] },
    { "id": 4, "tasks": ["9.2", "9.3", "9.4", "10.1"] }
  ]
}
```
