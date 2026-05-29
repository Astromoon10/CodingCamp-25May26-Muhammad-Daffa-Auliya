# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application that allows users to track personal expenses, manage a transaction list, and visualize spending distribution by category. It runs entirely in the browser with no backend server, persisting all data via the browser's Local Storage API. The application is delivered as a single-page web app (and optionally as a browser extension) built with HTML, CSS, and vanilla JavaScript.

## Glossary

- **App**: The Expense & Budget Visualizer web application.
- **Transaction**: A single expense entry consisting of an item name, a monetary amount, and a category.
- **Category**: One of three predefined spending classifications: Food, Transport, or Fun.
- **Transaction_List**: The scrollable, ordered collection of all Transactions currently stored in Local Storage.
- **Balance**: The running total of all Transaction amounts currently in the Transaction_List.
- **Input_Form**: The HTML form through which the user enters a new Transaction.
- **Chart**: The pie chart that visualizes spending distribution across Categories.
- **Local_Storage**: The browser's `localStorage` API used as the sole persistence mechanism.
- **Validator**: The client-side logic responsible for checking Input_Form field completeness before submission.

---

## Requirements

### Requirement 1: Transaction Input

**User Story:** As a user, I want to enter an item name, amount, and category through a form, so that I can record a new expense quickly.

#### Acceptance Criteria

1. THE Input_Form SHALL provide a text field for the item name (maximum 100 characters), a numeric field for the amount, and a dropdown selector for the Category (Food, Transport, Fun).
2. WHEN the user submits the Input_Form with all fields filled, THE App SHALL add a new Transaction to the Transaction_List and persist it to Local_Storage.
3. WHEN the user submits the Input_Form with one or more fields empty, THE Validator SHALL display an inline error message identifying the missing field(s) and SHALL NOT add a Transaction.
4. WHEN the user submits the Input_Form with an amount value outside the range 0.01–999,999,999.99 or with more than two decimal places, THE Validator SHALL display an inline error message and SHALL NOT add a Transaction.
5. WHEN a Transaction is successfully added, THE Input_Form SHALL reset all fields to their default empty/placeholder state, with the Category dropdown reset to "Food".

---

### Requirement 2: Transaction List Display

**User Story:** As a user, I want to see a scrollable list of all my recorded transactions, so that I can review my spending history at a glance.

#### Acceptance Criteria

1. THE Transaction_List SHALL display each Transaction's item name, amount (formatted as "$X.XX" with a dollar sign and exactly two decimal places), and Category.
2. WHILE the Transaction_List contains more items than the visible viewport allows, THE App SHALL render the Transaction_List in a scrollable container without truncating any entries.
3. WHEN the App loads, THE Transaction_List SHALL be populated from Local_Storage and display all previously persisted Transactions sorted with the most recently added Transaction first.
4. WHEN the Transaction_List contains no Transactions, THE App SHALL display a placeholder message indicating that no expenses have been recorded.

---

### Requirement 3: Delete Transaction

**User Story:** As a user, I want to delete individual transactions from the list, so that I can correct mistakes or remove outdated entries.

#### Acceptance Criteria

1. THE Transaction_List SHALL render a delete control (button or icon) for each Transaction entry.
2. WHEN the user activates the delete control for a Transaction, THE App SHALL immediately remove that Transaction from the Transaction_List and write the updated list to Local_Storage.
3. IF the Local_Storage write fails during a delete operation, THEN THE App SHALL display an inline error message and SHALL NOT remove the Transaction from the Transaction_List.
4. WHEN a Transaction is successfully deleted, THE App SHALL recalculate the Balance from the remaining Transactions and update the Chart to reflect the revised spending distribution, without requiring a page reload.

---

### Requirement 4: Total Balance Display

**User Story:** As a user, I want to see my total balance prominently at the top of the page, so that I always know my current spending total.

#### Acceptance Criteria

1. THE App SHALL display the Balance at the top of the page, formatted with a currency symbol and exactly two decimal places (e.g., "$12.50").
2. WHEN a Transaction is added, THE App SHALL recalculate and update the Balance within 100 milliseconds.
3. WHEN a Transaction is deleted, THE App SHALL recalculate and update the Balance within 100 milliseconds.
4. WHEN the Transaction_List is empty, THE App SHALL display a Balance of $0.00.
5. WHEN the sum of Transaction amounts is less than zero, THE App SHALL display the Balance with a leading minus sign (e.g., "-$5.00").

---

### Requirement 5: Spending Distribution Chart

**User Story:** As a user, I want to see a pie chart of my spending by category, so that I can understand where my money is going visually.

#### Acceptance Criteria

1. THE Chart SHALL render as a pie chart displaying the proportional spending for each Category that has at least one Transaction, calculated from all Transactions in the Transaction_List with no time-based filter.
2. WHEN a Transaction is added, THE App SHALL update the Chart to reflect the new spending distribution without requiring a page reload.
3. WHEN a Transaction is deleted, THE App SHALL update the Chart to reflect the revised spending distribution without requiring a page reload.
4. WHEN the Transaction_List is empty, THE App SHALL display the Chart area with a visible text message (e.g., "No data to display") rather than a broken or invisible chart.
5. WHEN all Transactions have been deleted and no Category has remaining spending, THE App SHALL display the Chart area with the visible empty-state text message.
6. THE Chart SHALL use a unique color for each Category slice that is not shared by any other Category slice, to ensure visual differentiation.
7. THE Chart SHALL display a legend identifying each Category and its associated color.

---

### Requirement 6: Data Persistence

**User Story:** As a user, I want my transactions to be saved between browser sessions, so that I do not lose my expense history when I close or refresh the page.

#### Acceptance Criteria

1. WHEN a Transaction is added, THE App SHALL write the updated Transaction_List to Local_Storage before reflecting the change in the UI, and SHALL NOT mark the add operation as complete until the write succeeds.
2. IF the Local_Storage write fails during an add operation, THEN THE App SHALL display a visible, non-blocking error banner (does not prevent further interaction) and SHALL NOT add the Transaction to the Transaction_List.
3. WHEN a Transaction is deleted, THE App SHALL write the updated Transaction_List to Local_Storage before reflecting the change in the UI, and SHALL NOT mark the delete operation as complete until the write succeeds.
4. IF the Local_Storage write fails during a delete operation, THEN THE App SHALL display a visible, non-blocking error banner and SHALL NOT remove the Transaction from the Transaction_List.
5. WHEN the App initializes, THE App SHALL read all Transactions from Local_Storage and restore the Transaction_List (all entries in their recorded order), the Balance (sum of all restored Transaction amounts), and the Chart (spending distribution of all restored Transactions) to the state they were in at the end of the previous session.
6. IF Local_Storage is unavailable or returns a JSON parse error on initialization, THEN THE App SHALL initialize with an empty Transaction_List and display a visible, non-blocking warning banner informing the user that saved data could not be loaded.

---

### Requirement 7: Browser Compatibility

**User Story:** As a user, I want the app to work correctly in any modern browser, so that I can use it regardless of my preferred browser.

#### Acceptance Criteria

1. THE App SHALL render and function correctly in the latest stable release of Chrome, Firefox, Edge, and Safari available at the time of testing, with no broken layouts, no overlapping elements, no missing content, and all interactive features fully operable.
2. THE App SHALL use only standard HTML5, CSS3, and ECMAScript 2017 (ES8) or earlier language features, except where a polyfill is explicitly included.
3. WHEN the App is opened in a browser that does not support the `localStorage` API, THE App SHALL display a visible warning message informing the user that the browser is unsupported and data will not be persisted.

---

### Requirement 8: Performance

**User Story:** As a user, I want the app to load quickly and respond without lag, so that recording expenses feels effortless.

#### Acceptance Criteria

1. THE App SHALL complete its initial render — defined as the Transaction_List being visible and interactive — within 2 seconds on a device with at least 2 GB RAM connected to a network with at least 25 Mbps download speed and no more than 50 ms latency.
2. WHEN the user adds or deletes a Transaction, THE App SHALL update the Balance, Transaction_List, and Chart within 300 milliseconds.

---

### Requirement 9: File and Code Structure

**User Story:** As a developer, I want the project to follow a clean, minimal file structure, so that the codebase is easy to read and maintain.

#### Acceptance Criteria

1. THE App SHALL contain exactly one CSS file located inside a `css/` directory.
2. THE App SHALL contain exactly one JavaScript file located inside a `js/` directory.
3. THE App SHALL be launchable by opening a single `index.html` file directly in a browser via the `file://` protocol, rendering without errors and loading all assets using relative paths, without requiring a build step or local server.
