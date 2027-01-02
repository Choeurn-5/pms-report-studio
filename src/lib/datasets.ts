import {
  addDaysYmd,
  diffDaysYmd,
  extractYmd,
  getTodayYmd,
  utcIsoToLocalHms,
} from "@/lib/dates";
import type {
  ColumnType,
  CombinedDatasetKey,
  DatasetDefinition,
  DatasetFieldDef,
  DatasetKey,
  NormalizedRow,
  RawDatasetKey,
  ReportTemplate,
} from "@/types/pms";

export const RAW_DATASET_KEYS: RawDatasetKey[] = [
  "paymentsdb",
  "reservationdetaileddb",
  "FullProductList",
  "chargesdb",
  "shift_activations",
];

export const COMBINED_DATASET_REQUIREMENTS: Record<CombinedDatasetKey, RawDatasetKey[]> = {
  combined_ledger: [
    "paymentsdb",
    "chargesdb",
    "reservationdetaileddb",
    "shift_activations",
    "FullProductList",
  ],
  combined_reservations: [
    "reservationdetaileddb",
    "chargesdb",
    "paymentsdb",
    "shift_activations",
  ],
  combined_shifts: ["shift_activations", "paymentsdb"],
  combined_daily: ["reservationdetaileddb", "chargesdb", "paymentsdb"],
  pos_checks: [
    "chargesdb",
    "paymentsdb",
    "FullProductList",
    "reservationdetaileddb",
    "shift_activations",
  ],
  night_audit: [
    "reservationdetaileddb",
    "chargesdb",
    "paymentsdb",
    "FullProductList",
    "shift_activations",
  ],
  breakfast_breakdown: [
    "reservationdetaileddb",
    "chargesdb",
    "paymentsdb",
    "FullProductList",
    "shift_activations",
  ],
  revenue_analysis: [
    "reservationdetaileddb",
    "chargesdb",
    "paymentsdb",
    "FullProductList",
    "shift_activations",
  ],
  history_forecast: ["reservationdetaileddb", "chargesdb"],
};

export function isCombinedDataset(key: DatasetKey): key is CombinedDatasetKey {
  return (
    key === "combined_ledger" ||
    key === "combined_reservations" ||
    key === "combined_shifts" ||
    key === "combined_daily" ||
    key === "pos_checks" ||
    key === "night_audit" ||
    key === "breakfast_breakdown" ||
    key === "revenue_analysis" ||
    key === "history_forecast"
  );
}

export const DATASET_DEFINITIONS: Record<DatasetKey, DatasetDefinition> = {
  paymentsdb: {
    key: "paymentsdb",
    name: "Funds Transactions",
    shortName: "Funds",
    description: "Collections, deposits, withdrawals, payment methods (ABA, Cash, Card), and shift receipts.",
    defaultDateField: "date_day",
    dateFields: [
      { key: "date_day", label: "Transaction Date" },
    ],
    fields: [
      { key: "id", label: "Tx ID", type: "number", defaultVisible: true, filterable: true },
      { key: "date", label: "Timestamp", type: "datetime", defaultVisible: true, filterable: true },
      { key: "date_day", label: "Date", type: "date", defaultVisible: false, filterable: true, groupable: true },
      { key: "paymenttype", label: "Payment Type", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "paytype", label: "Method", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "guestname", label: "Guest Name", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "room", label: "Room", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "collect", label: "Collect", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "deposit", label: "Deposit", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "withdraw", label: "Withdraw", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "added", label: "Added", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "net_amount", label: "Net Flow", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "creditcard", label: "Card Info", type: "string", defaultVisible: false, filterable: true },
      { key: "source", label: "Source", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "description", label: "Description", type: "string", defaultVisible: true, filterable: true },
      { key: "staff_user", label: "Staff", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "usercreated", label: "User & IP", type: "string", defaultVisible: false, filterable: true },
      { key: "shift_id", label: "Shift ID", type: "number", defaultVisible: false, filterable: true, groupable: true },
      { key: "paytype_id", label: "Paytype ID", type: "number", defaultVisible: false, filterable: true },
      { key: "creditcard_id", label: "Credit Card ID", type: "number", defaultVisible: false, filterable: true },
      { key: "reservation_id", label: "Reservation ID", type: "number", defaultVisible: false, filterable: true },
      { key: "party_id", label: "Party ID", type: "number", defaultVisible: false, filterable: true },
      { key: "folio_id", label: "Folio ID", type: "number", defaultVisible: false, filterable: true },
      { key: "is_credit_card", label: "Is Card Payment", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "is_deposit_tx", label: "Is Deposit Tx", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "account_scope", label: "Account Scope", type: "badge", defaultVisible: false, filterable: true, groupable: true },
    ],
  },

  reservationdetaileddb: {
    key: "reservationdetaileddb",
    name: "Detailed Reservation List",
    shortName: "Reservations",
    description: "Bookings, check-in/out dates, nights, room types, OTA/booking sources, ADR, payments, and balances.",
    defaultDateField: "cindate",
    dateFields: [
      { key: "cindate", label: "Check-in Date" },
      { key: "coutdate", label: "Check-out Date" },
      { key: "created_day", label: "Booking Created Date" },
    ],
    fields: [
      { key: "id", label: "Res ID", type: "number", defaultVisible: true, filterable: true },
      { key: "cindate", label: "Check-in", type: "date", defaultVisible: true, filterable: true, groupable: true },
      { key: "coutdate", label: "Check-out", type: "date", defaultVisible: true, filterable: true, groupable: true },
      { key: "nights", label: "Nights", type: "number", defaultVisible: true, aggregatable: true },
      { key: "roomno", label: "Room #", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "roomtype", label: "Room Type", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "guest_name", label: "Guest Name", type: "string", defaultVisible: true, filterable: true },
      { key: "firstname", label: "First Name", type: "string", defaultVisible: false, filterable: true },
      { key: "lastname", label: "Last Name", type: "string", defaultVisible: false, filterable: true },
      { key: "country", label: "Country", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "source", label: "Source / Channel", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "avg_rate", label: "Avg Rate", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "est_room_total", label: "Est. Room Total", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "payments", label: "Payments", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "balance", label: "Balance", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "balance_status", label: "Balance Status", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "has_balance", label: "Has Balance Due", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "state", label: "State Code", type: "number", defaultVisible: false, filterable: true, groupable: true },
      { key: "state_label", label: "Reservation Status", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "nadult", label: "Adults", type: "number", defaultVisible: false, aggregatable: true },
      { key: "nchild", label: "Children", type: "number", defaultVisible: false, aggregatable: true },
      { key: "total_guests", label: "Guests", type: "number", defaultVisible: true, aggregatable: true },
      { key: "phone", label: "Phone", type: "string", defaultVisible: false, filterable: true },
      { key: "email", label: "Email", type: "string", defaultVisible: false, filterable: true },
      { key: "gender", label: "Gender", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "dateofbirth", label: "Date of Birth", type: "string", defaultVisible: false, filterable: true },
      { key: "party", label: "Party", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "roomassigned", label: "Room Assigned", type: "string", defaultVisible: false, filterable: true },
      { key: "staff_user", label: "Created By (Short)", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "usercreated", label: "User Created (Full)", type: "string", defaultVisible: false, filterable: true },
      { key: "created_day", label: "Created Date", type: "date", defaultVisible: false, filterable: true, groupable: true },
      { key: "datecreated", label: "Created Timestamp", type: "datetime", defaultVisible: false, filterable: true },
      { key: "usernote", label: "Notes", type: "string", defaultVisible: false, filterable: true },
    ],
  },

  FullProductList: {
    key: "FullProductList",
    name: "Full Product List",
    shortName: "Products",
    description: "POS & hotel products, categories, outlets, pricing ex/incl tax, account codes, and tax rates.",
    defaultDateField: "modified_day",
    dateFields: [
      { key: "modified_day", label: "Last Modified Date" },
      { key: "created_day", label: "Created Date" },
    ],
    fields: [
      { key: "product_id", label: "Product ID", type: "number", defaultVisible: true, filterable: true },
      { key: "product_code", label: "Code", type: "string", defaultVisible: true, filterable: true },
      { key: "product_name", label: "Product Name", type: "string", defaultVisible: true, filterable: true },
      { key: "category_id", label: "Category ID", type: "number", defaultVisible: false, filterable: true },
      { key: "category_name", label: "Category", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "category_enabled", label: "Category Enabled", type: "boolean", defaultVisible: false, filterable: true },
      { key: "category_discountable", label: "Discountable", type: "boolean", defaultVisible: false, filterable: true },
      { key: "category_display_order", label: "Category Order", type: "number", defaultVisible: false, aggregatable: true },
      { key: "category_kitchen_printer", label: "Kitchen Printer", type: "string", defaultVisible: false, filterable: true },
      { key: "category_json", label: "Category JSON", type: "string", defaultVisible: false },
      { key: "pos_point_id", label: "POS Outlet ID", type: "number", defaultVisible: false, filterable: true },
      { key: "pos_point_name", label: "POS Outlet", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "pos_point_enabled", label: "POS Enabled", type: "boolean", defaultVisible: false, filterable: true },
      { key: "pos_point_type", label: "POS Type", type: "number", defaultVisible: false, filterable: true },
      { key: "pos_point_separate", label: "POS Separate", type: "boolean", defaultVisible: false, filterable: true },
      { key: "pos_point_json", label: "POS JSON", type: "string", defaultVisible: false },
      { key: "account_code", label: "Account Code", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "account_group_1", label: "Account Group 1 (Dept)", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "account_group_2", label: "Account Group 2 (Type)", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "account_group_3", label: "Account Group 3 (Bucket)", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "product_tags", label: "Multi-Type Tags", type: "string", defaultVisible: false, filterable: true },
      { key: "product_all_types", label: "Account / Product Types", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "sheet_sync_status", label: "Sheet Sync", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "price_excluding_tax", label: "Price (Excl. Tax)", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "tax_only_label", label: "Tax", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "tax_only_rate", label: "Tax % (Excl. SVC)", type: "number", defaultVisible: false, aggregatable: true },
      { key: "tax_only_amount", label: "Tax Amt", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "service_charge_label", label: "Service Charge", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "service_charge_rate", label: "Service Charge %", type: "number", defaultVisible: false, aggregatable: true },
      { key: "service_charge_amount", label: "SVC Amt", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "price_including_percentage_tax", label: "Price (Incl. Tax)", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "percentage_tax_rate", label: "Total Tax + SVC %", type: "number", defaultVisible: true, aggregatable: true },
      { key: "tax_ids", label: "Tax IDs", type: "string", defaultVisible: false, filterable: true },
      { key: "tax_names", label: "Tax Labels (Raw)", type: "string", defaultVisible: false, filterable: true },
      { key: "tax_values", label: "Tax Values (Raw)", type: "string", defaultVisible: false, filterable: true },
      { key: "tax_types", label: "Tax Types (Raw)", type: "string", defaultVisible: false, filterable: true },
      { key: "toppings_summary", label: "Toppings", type: "string", defaultVisible: true, filterable: true },
      { key: "toppings_groups", label: "Topping Groups", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "toppings_count", label: "Toppings Count", type: "number", defaultVisible: false, aggregatable: true },
      { key: "has_toppings", label: "Has Toppings", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "product_enabled", label: "Enabled", type: "boolean", defaultVisible: true, filterable: true, groupable: true },
      { key: "custom_product", label: "Custom Item", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "toppings", label: "Toppings JSON", type: "string", defaultVisible: false },
      { key: "product_json", label: "Product JSON", type: "string", defaultVisible: false },
      { key: "modified_day", label: "Modified Date", type: "date", defaultVisible: true, filterable: true, groupable: true },
      { key: "product_last_modified_date", label: "Modified Timestamp", type: "datetime", defaultVisible: false },
      { key: "created_day", label: "Created Date", type: "date", defaultVisible: false, filterable: true, groupable: true },
      { key: "product_date_created", label: "Created Timestamp", type: "datetime", defaultVisible: false },
      { key: "product_created_by", label: "Created By", type: "string", defaultVisible: false, filterable: true },
      { key: "product_last_modified_by", label: "Modified By", type: "string", defaultVisible: false, filterable: true },
      { key: "product_item_type", label: "Product Type (JSON)", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "product_service_type", label: "Service Type (JSON)", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "product_service_categories", label: "Service Categories (JSON)", type: "string", defaultVisible: false, filterable: true },
      { key: "pos_ticket_print_size", label: "Ticket Print Size (JSON)", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "pos_use_payment_gateway", label: "POS Payment Gateway (JSON)", type: "boolean", defaultVisible: false, filterable: true },
      { key: "pos_happy_hour_count", label: "Happy Hour Rules (JSON)", type: "number", defaultVisible: false, aggregatable: true },
      { key: "charge_category", label: "Charge Category", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "account_scope", label: "Account Scope", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "is_credit_card", label: "Is Card Payment", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "is_deposit_tx", label: "Is Deposit Tx", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "is_discount", label: "Discount / Adj.", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "state_label", label: "Reservation Status", type: "badge", defaultVisible: false, filterable: true, groupable: true },
    ],
  },

  chargesdb: {
    key: "chargesdb",
    name: "Product & Service Transactions",
    shortName: "Charges",
    description: "Posted room rates, service charges, POS charges, taxes, quantities, and folio/reservation links.",
    defaultDateField: "chargedate",
    dateFields: [
      { key: "chargedate", label: "Charge Date" },
      { key: "created_day", label: "Created Date" },
      { key: "cindate", label: "Check-in Date" },
    ],
    fields: [
      { key: "id", label: "Charge ID", type: "number", defaultVisible: true, filterable: true },
      { key: "chargedate", label: "Charge Date", type: "date", defaultVisible: true, filterable: true, groupable: true },
      { key: "typeofcharge", label: "Charge Type", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "product", label: "Product / Room", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "tax", label: "Tax / Service", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "whopays", label: "Who Pays", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "qty", label: "Qty", type: "number", defaultVisible: true, aggregatable: true },
      { key: "amount", label: "Amount", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "cindate", label: "Check-in", type: "date", defaultVisible: false, filterable: true },
      { key: "coutdate", label: "Check-out", type: "date", defaultVisible: false, filterable: true },
      { key: "staff_user", label: "Staff", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "usercreated", label: "User Created (Full)", type: "string", defaultVisible: false, filterable: true },
      { key: "reservation_id", label: "Reservation ID", type: "number", defaultVisible: true, filterable: true },
      { key: "folio_id", label: "Folio ID", type: "number", defaultVisible: false, filterable: true },
      { key: "folioitem_id", label: "Folio Item ID", type: "number", defaultVisible: false, filterable: true },
      { key: "reservationaddon_id", label: "Reservation Addon ID", type: "number", defaultVisible: false, filterable: true },
      { key: "reservationdailyrate_id", label: "Daily Rate ID", type: "number", defaultVisible: false, filterable: true },
      { key: "party_id", label: "Party ID", type: "number", defaultVisible: false, filterable: true },
      { key: "created_day", label: "Created Date", type: "date", defaultVisible: false, filterable: true },
      { key: "datecreated", label: "Created Timestamp", type: "datetime", defaultVisible: false },
      { key: "charge_category", label: "Charge Category", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "account_scope", label: "Account Scope", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "is_discount", label: "Discount / Adj.", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
    ],
  },

  shift_activations: {
    key: "shift_activations",
    name: "Shift Start / Ends",
    shortName: "Shifts",
    description: "Cashier, front desk, and POS shift activations, active states, and operator logs.",
    defaultDateField: "started_day",
    dateFields: [
      { key: "started_day", label: "Shift Start Date" },
      { key: "created_day", label: "Record Created Date" },
    ],
    fields: [
      { key: "id", label: "Shift ID", type: "number", defaultVisible: true, filterable: true },
      { key: "shiftname", label: "Shift Name", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "active", label: "Active", type: "boolean", defaultVisible: true, filterable: true, groupable: true },
      { key: "startedat", label: "Started At", type: "datetime", defaultVisible: true, filterable: true },
      { key: "started_day", label: "Start Date", type: "date", defaultVisible: true, filterable: true, groupable: true },
      { key: "lastmodifieddate", label: "Last Modified", type: "datetime", defaultVisible: true },
      { key: "staff_user", label: "Staff", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "usercreated", label: "User Created (Full)", type: "string", defaultVisible: false, filterable: true },
      { key: "lastmodifieduser", label: "Modified By", type: "string", defaultVisible: false, filterable: true },
      { key: "dateCreated", label: "Created Timestamp", type: "datetime", defaultVisible: false, filterable: true },
      { key: "created_day", label: "Created Date", type: "date", defaultVisible: false, filterable: true },
    ],
  },

  combined_ledger: {
    key: "combined_ledger",
    name: "All-in-One Combined PMS Ledger",
    shortName: "All Combined",
    description:
      "Master unified table combining Shift Start/Ends + Funds Transactions + Detailed Reservations + Product & Service Charges + Full Product Catalog.",
    defaultDateField: "activity_date",
    dateFields: [
      { key: "activity_date", label: "Activity Date" },
      { key: "cindate", label: "Check-in Date" },
      { key: "coutdate", label: "Check-out Date" },
      { key: "shift_started_day", label: "Shift Start Date" },
    ],
    fields: [
      { key: "entry_uid", label: "Entry UID", type: "string", defaultVisible: false, filterable: true },
      { key: "entry_type", label: "Record Type", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "activity_date", label: "Date", type: "date", defaultVisible: true, filterable: true, groupable: true },
      { key: "activity_timestamp", label: "Timestamp", type: "datetime", defaultVisible: false },
      { key: "shift_id", label: "Shift ID", type: "number", defaultVisible: false, filterable: true, groupable: true },
      { key: "shiftname", label: "Shift Name", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "shift_active", label: "Shift Active", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "reservation_id", label: "Res ID", type: "number", defaultVisible: true, filterable: true },
      { key: "guest_name", label: "Guest Name", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "roomno", label: "Room #", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "roomtype", label: "Room Type", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "source", label: "Booking Source", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "country", label: "Country", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "cindate", label: "Check-in", type: "date", defaultVisible: false, filterable: true },
      { key: "coutdate", label: "Check-out", type: "date", defaultVisible: false, filterable: true },
      { key: "nights", label: "Nights", type: "number", defaultVisible: false, aggregatable: true },
      { key: "paytype", label: "Payment Method", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "paymenttype", label: "Payment / Charge Type", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "product_name", label: "Product / Item", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "category_name", label: "Product Category", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "pos_point_name", label: "POS Outlet", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "account_code", label: "Account Code", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "tax", label: "Tax Label", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "whopays", label: "Who Pays", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "qty", label: "Qty", type: "number", defaultVisible: false, aggregatable: true },
      { key: "charge_amount", label: "Charge Amount", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "collect", label: "Collect", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "deposit", label: "Deposit", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "withdraw", label: "Withdraw", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "net_cash_flow", label: "Net Cash Flow", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "res_balance", label: "Res Balance", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "staff_user", label: "Staff", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "usercreated", label: "User Created (Full)", type: "string", defaultVisible: false, filterable: true },
      { key: "description", label: "Description", type: "string", defaultVisible: false, filterable: true },
      { key: "shift_startedat", label: "Shift Started At", type: "datetime", defaultVisible: false },
      { key: "shift_started_day", label: "Shift Start Date", type: "date", defaultVisible: false, filterable: true },
      { key: "shift_dateCreated", label: "Shift Created Timestamp", type: "datetime", defaultVisible: false },
      { key: "shift_lastmodifieddate", label: "Shift Last Modified", type: "datetime", defaultVisible: false },
      { key: "shift_usercreated", label: "Shift Created By", type: "string", defaultVisible: false, filterable: true },
      { key: "shift_lastmodifieduser", label: "Shift Modified By", type: "string", defaultVisible: false, filterable: true },
      { key: "payment_id", label: "Payment Tx ID", type: "number", defaultVisible: false, filterable: true },
      { key: "payment_source", label: "Payment Source (Raw)", type: "string", defaultVisible: false, filterable: true },
      { key: "payment_guestname", label: "Payment Guest Name (Raw)", type: "string", defaultVisible: false, filterable: true },
      { key: "charge_id", label: "Charge Tx ID", type: "number", defaultVisible: false, filterable: true },
      { key: "paytype_id", label: "Paytype ID", type: "number", defaultVisible: false, filterable: true },
      { key: "creditcard_id", label: "Credit Card ID", type: "number", defaultVisible: false, filterable: true },
      { key: "creditcard", label: "Card Info", type: "string", defaultVisible: false, filterable: true },
      { key: "added", label: "Payment Added", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "party_id", label: "Party ID", type: "number", defaultVisible: false, filterable: true },
      { key: "folio_id", label: "Folio ID", type: "number", defaultVisible: false, filterable: true },
      { key: "folioitem_id", label: "Folio Item ID", type: "number", defaultVisible: false, filterable: true },
      { key: "reservationaddon_id", label: "Addon ID", type: "number", defaultVisible: false, filterable: true },
      { key: "reservationdailyrate_id", label: "Daily Rate ID", type: "number", defaultVisible: false, filterable: true },
      { key: "firstname", label: "Guest First Name", type: "string", defaultVisible: false, filterable: true },
      { key: "lastname", label: "Guest Last Name", type: "string", defaultVisible: false, filterable: true },
      { key: "phone", label: "Guest Phone", type: "string", defaultVisible: false, filterable: true },
      { key: "email", label: "Guest Email", type: "string", defaultVisible: false, filterable: true },
      { key: "gender", label: "Guest Gender", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "dateofbirth", label: "Guest DOB", type: "string", defaultVisible: false, filterable: true },
      { key: "res_state", label: "Res State Code", type: "number", defaultVisible: false, filterable: true, groupable: true },
      { key: "nadult", label: "Adults", type: "number", defaultVisible: false, aggregatable: true },
      { key: "nchild", label: "Children", type: "number", defaultVisible: false, aggregatable: true },
      { key: "total_guests", label: "Total Guests", type: "number", defaultVisible: false, aggregatable: true },
      { key: "avg_rate", label: "Res Avg Rate", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "res_est_room_total", label: "Res Est. Room Total", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "res_payments", label: "Res Total Payments", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "party", label: "Res Party Flag", type: "string", defaultVisible: false, filterable: true },
      { key: "roomassigned", label: "Room Assigned", type: "string", defaultVisible: false, filterable: true },
      { key: "res_datecreated", label: "Res Created Timestamp", type: "datetime", defaultVisible: false },
      { key: "res_created_day", label: "Res Created Date", type: "date", defaultVisible: false, filterable: true },
      { key: "res_usercreated", label: "Res Created By", type: "string", defaultVisible: false, filterable: true },
      { key: "usernote", label: "Reservation Notes", type: "string", defaultVisible: false, filterable: true },
      { key: "product_id", label: "Product ID", type: "number", defaultVisible: false, filterable: true },
      { key: "product_code", label: "Product Code", type: "string", defaultVisible: false, filterable: true },
      { key: "price_excluding_tax", label: "Product Price (Excl. Tax)", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "price_including_percentage_tax", label: "Product Price (Incl. Tax)", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "percentage_tax_rate", label: "Product Tax %", type: "number", defaultVisible: false, aggregatable: true },
      { key: "tax_ids", label: "Product Tax IDs", type: "string", defaultVisible: false, filterable: true },
      { key: "tax_names", label: "Product Tax Labels", type: "string", defaultVisible: false, filterable: true },
      { key: "tax_values", label: "Product Tax Values", type: "string", defaultVisible: false, filterable: true },
      { key: "tax_types", label: "Product Tax Types", type: "string", defaultVisible: false, filterable: true },
      { key: "product_enabled", label: "Product Enabled", type: "boolean", defaultVisible: false, filterable: true },
      { key: "custom_product", label: "Custom Product", type: "boolean", defaultVisible: false, filterable: true },
      { key: "toppings", label: "Product Toppings JSON", type: "string", defaultVisible: false },
      { key: "product_json", label: "Product JSON", type: "string", defaultVisible: false },
      { key: "product_date_created", label: "Product Created Timestamp", type: "datetime", defaultVisible: false },
      { key: "product_last_modified_date", label: "Product Modified Timestamp", type: "datetime", defaultVisible: false },
      { key: "product_created_by", label: "Product Created By", type: "string", defaultVisible: false, filterable: true },
      { key: "product_last_modified_by", label: "Product Modified By", type: "string", defaultVisible: false, filterable: true },
      { key: "category_id", label: "Category ID", type: "number", defaultVisible: false, filterable: true },
      { key: "category_enabled", label: "Category Enabled", type: "boolean", defaultVisible: false, filterable: true },
      { key: "category_discountable", label: "Category Discountable", type: "boolean", defaultVisible: false, filterable: true },
      { key: "category_display_order", label: "Category Display Order", type: "number", defaultVisible: false },
      { key: "category_kitchen_printer", label: "Category Kitchen Printer", type: "string", defaultVisible: false, filterable: true },
      { key: "category_json", label: "Category JSON", type: "string", defaultVisible: false },
      { key: "pos_point_id", label: "POS Outlet ID", type: "number", defaultVisible: false, filterable: true },
      { key: "pos_point_enabled", label: "POS Outlet Enabled", type: "boolean", defaultVisible: false, filterable: true },
      { key: "pos_point_type", label: "POS Outlet Type", type: "number", defaultVisible: false, filterable: true },
      { key: "pos_point_separate", label: "POS Outlet Separate", type: "boolean", defaultVisible: false, filterable: true },
      { key: "pos_point_json", label: "POS Outlet JSON", type: "string", defaultVisible: false },
      { key: "product_item_type", label: "Product Type (JSON)", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "product_service_type", label: "Service Type (JSON)", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "product_service_categories", label: "Service Categories (JSON)", type: "string", defaultVisible: false, filterable: true },
      { key: "pos_ticket_print_size", label: "Ticket Print Size (JSON)", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "pos_use_payment_gateway", label: "POS Payment Gateway (JSON)", type: "boolean", defaultVisible: false, filterable: true },
      { key: "pos_happy_hour_count", label: "Happy Hour Rules (JSON)", type: "number", defaultVisible: false, aggregatable: true },
      { key: "charge_category", label: "Charge Category", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "account_scope", label: "Account Scope", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "is_credit_card", label: "Is Card Payment", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "is_deposit_tx", label: "Is Deposit Tx", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "is_discount", label: "Discount / Adj.", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "state_label", label: "Reservation Status", type: "badge", defaultVisible: false, filterable: true, groupable: true },
    ],
  },

  combined_reservations: {
    key: "combined_reservations",
    name: "360° Combined Reservations",
    shortName: "Res 360°",
    description:
      "Detailed Reservations joined with total Product/Service Charges, Funds Collected, Payment Methods, and Shifts.",
    defaultDateField: "cindate",
    dateFields: [
      { key: "cindate", label: "Check-in Date" },
      { key: "coutdate", label: "Check-out Date" },
      { key: "created_day", label: "Booking Created Date" },
    ],
    fields: [
      { key: "id", label: "Res ID", type: "number", defaultVisible: true, filterable: true },
      { key: "cindate", label: "Check-in", type: "date", defaultVisible: true, filterable: true, groupable: true },
      { key: "coutdate", label: "Check-out", type: "date", defaultVisible: true, filterable: true, groupable: true },
      { key: "nights", label: "Nights", type: "number", defaultVisible: true, aggregatable: true },
      { key: "roomno", label: "Room #", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "roomtype", label: "Room Type", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "guest_name", label: "Guest Name", type: "string", defaultVisible: true, filterable: true },
      { key: "country", label: "Country", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "source", label: "Source / Channel", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "avg_rate", label: "Avg Rate", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "room_charges", label: "Room Charges", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "tax_charges", label: "Tax & Service", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "other_charges", label: "POS / Other Charges", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "total_charges", label: "Total Charges", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "total_collected", label: "Funds Collected", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "total_deposits", label: "Deposits", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "total_withdrawals", label: "Withdrawals", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "net_paid", label: "Net Paid", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "balance", label: "PMS Balance", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "balance_status", label: "Balance Status", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "has_balance", label: "Has Balance Due", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "has_deposit", label: "Has Payment / Deposit", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "payment_methods", label: "Payment Methods", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "shift_names", label: "Shifts", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "charge_count", label: "Charge Items", type: "number", defaultVisible: false, aggregatable: true },
      { key: "payment_count", label: "Payment Txs", type: "number", defaultVisible: false, aggregatable: true },
      { key: "firstname", label: "First Name", type: "string", defaultVisible: false, filterable: true },
      { key: "lastname", label: "Last Name", type: "string", defaultVisible: false, filterable: true },
      { key: "phone", label: "Phone", type: "string", defaultVisible: false, filterable: true },
      { key: "email", label: "Email", type: "string", defaultVisible: false, filterable: true },
      { key: "gender", label: "Gender", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "dateofbirth", label: "Date of Birth", type: "string", defaultVisible: false, filterable: true },
      { key: "state", label: "State Code", type: "number", defaultVisible: false, filterable: true, groupable: true },
      { key: "state_label", label: "Reservation Status", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "nadult", label: "Adults", type: "number", defaultVisible: false, aggregatable: true },
      { key: "nchild", label: "Children", type: "number", defaultVisible: false, aggregatable: true },
      { key: "total_guests", label: "Total Guests", type: "number", defaultVisible: false, aggregatable: true },
      { key: "est_room_total", label: "Est. Room Total", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "payments", label: "PMS Payments Field", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "party", label: "Party", type: "string", defaultVisible: false, filterable: true },
      { key: "roomassigned", label: "Room Assigned", type: "string", defaultVisible: false, filterable: true },
      { key: "staff_user", label: "Created By", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "usercreated", label: "User Created (Full)", type: "string", defaultVisible: false, filterable: true },
      { key: "created_day", label: "Created Date", type: "date", defaultVisible: false, filterable: true },
      { key: "datecreated", label: "Created Timestamp", type: "datetime", defaultVisible: false },
      { key: "usernote", label: "Notes", type: "string", defaultVisible: false, filterable: true },
    ],
  },

  combined_shifts: {
    key: "combined_shifts",
    name: "Combined Shift Cashflow Summary",
    shortName: "Shift Cashflow",
    description:
      "Shift Start/Ends joined with Funds Transactions showing collections, deposits, withdrawals, and net cash per shift.",
    defaultDateField: "started_day",
    dateFields: [
      { key: "started_day", label: "Shift Start Date" },
      { key: "created_day", label: "Record Created Date" },
    ],
    fields: [
      { key: "id", label: "Shift ID", type: "number", defaultVisible: true, filterable: true },
      { key: "shiftname", label: "Shift Name", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "active", label: "Active", type: "boolean", defaultVisible: true, filterable: true, groupable: true },
      { key: "startedat", label: "Started At", type: "datetime", defaultVisible: true, filterable: true },
      { key: "started_day", label: "Start Date", type: "date", defaultVisible: true, filterable: true, groupable: true },
      { key: "staff_user", label: "Operator", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "tx_count", label: "Transactions", type: "number", defaultVisible: true, aggregatable: true },
      { key: "total_collect", label: "Total Collect", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "total_deposit", label: "Total Deposit", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "total_withdraw", label: "Total Withdraw", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "net_cashflow", label: "Net Cashflow", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "payment_methods", label: "Methods Used", type: "string", defaultVisible: true, filterable: true },
      { key: "reservations_touched", label: "Reservations", type: "number", defaultVisible: true, aggregatable: true },
      { key: "lastmodifieddate", label: "Last Modified", type: "datetime", defaultVisible: false },
      { key: "lastmodifieduser", label: "Modified By", type: "string", defaultVisible: false, filterable: true },
      { key: "usercreated", label: "User Created (Full)", type: "string", defaultVisible: false, filterable: true },
      { key: "dateCreated", label: "Created Timestamp", type: "datetime", defaultVisible: false },
      { key: "created_day", label: "Created Date", type: "date", defaultVisible: false, filterable: true },
    ],
  },

  combined_daily: {
    key: "combined_daily",
    name: "Combined Daily Summary (Audit & Occupancy)",
    shortName: "Daily Summary",
    description:
      "Daily rollup combining Night Audit, Trial Balance, Managers Summary, House Count, and Forecast metrics from live PMS charges, payments, and stays.",
    defaultDateField: "date",
    dateFields: [{ key: "date", label: "Business Date" }],
    fields: [
      { key: "date", label: "Business Date", type: "date", defaultVisible: true, filterable: true, groupable: true },
      { key: "occupied_rooms", label: "Occupied Rooms", type: "number", defaultVisible: true, aggregatable: true },
      { key: "arrivals", label: "Arrivals", type: "number", defaultVisible: true, aggregatable: true },
      { key: "departures", label: "Departures", type: "number", defaultVisible: true, aggregatable: true },
      { key: "stayovers", label: "Stayovers", type: "number", defaultVisible: false, aggregatable: true },
      { key: "adults", label: "Adults", type: "number", defaultVisible: false, aggregatable: true },
      { key: "children", label: "Children", type: "number", defaultVisible: false, aggregatable: true },
      { key: "total_guests", label: "Total Guests", type: "number", defaultVisible: true, aggregatable: true },
      { key: "blocked_rooms", label: "Blocked / OOO", type: "number", defaultVisible: false, aggregatable: true },
      { key: "cancellations_noshows", label: "Cancel / No-Show", type: "number", defaultVisible: false, aggregatable: true },
      { key: "new_reservations", label: "Bookings Created", type: "number", defaultVisible: false, aggregatable: true },
      { key: "room_revenue", label: "Room Revenue", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "expected_room_revenue", label: "Booked Room Rev (Est.)", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "adr_estimate", label: "ADR (Est.)", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "pos_service_revenue", label: "POS / Folio Rev", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "tax_revenue", label: "Tax & Service", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "addons_adjustments", label: "Add-ons & Adj.", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "total_charges", label: "Total Charges", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "cash_collected", label: "Cash Collected", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "card_collected", label: "Card Collected", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "other_collected", label: "Bank / Other", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "total_collected", label: "Total Collected", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "deposits_collected", label: "Deposits", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "withdrawals", label: "Withdrawals", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "net_cash_flow", label: "Net Cash Flow", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "charges_vs_cash_variance", label: "Charges - Net Cash", type: "currency", defaultVisible: false, aggregatable: true },
    ],
  },

  pos_checks: {
    key: "pos_checks",
    name: "POS Check Detail (Bills per Day)",
    shortName: "POS Checks",
    description:
      "POS-only bill-by-bill check ledger grouped by Folio/Check # with item codes, quantities, unit prices, discounts, tax-inclusive extended amounts, settlement/Bill-to-Room lines, and daily check totals.",
    defaultDateField: "check_date",
    dateFields: [{ key: "check_date", label: "Check / Bill Date" }],
    fields: [
      { key: "check_no", label: "Check #", type: "number", defaultVisible: true, filterable: true, groupable: true },
      { key: "daily_check_no", label: "Day Check #", type: "number", defaultVisible: false, filterable: true },
      { key: "folio_id", label: "Folio ID", type: "number", defaultVisible: false, filterable: true, groupable: true },
      { key: "line_type", label: "Line Type", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "item_code", label: "Item", type: "string", defaultVisible: true, filterable: true },
      { key: "description", label: "Description", type: "string", defaultVisible: true, filterable: true },
      { key: "check_date", label: "Date", type: "date", defaultVisible: true, filterable: true, groupable: true },
      { key: "check_time", label: "Time", type: "string", defaultVisible: true, filterable: true },
      { key: "qty", label: "Quantity", type: "number", defaultVisible: true, aggregatable: true },
      { key: "unit_price", label: "Price", type: "currency", defaultVisible: true },
      { key: "discounts", label: "Discounts", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "extended_amt", label: "Extended Amt", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "base_amount", label: "Subtotal (Excl. Tax)", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "tax_amount", label: "Tax", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "item_sales_amount", label: "Item Sales", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "check_total", label: "Check Total", type: "currency", defaultVisible: false },
      { key: "employee", label: "Employee", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "guest_count", label: "Guest Count", type: "number", defaultVisible: false },
      { key: "room_no", label: "Room #", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "guest_name", label: "Guest Name", type: "string", defaultVisible: false, filterable: true },
      { key: "bill_type", label: "Bill Type", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "settlement_method", label: "Settlement", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "pos_point_name", label: "POS Outlet", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "category_name", label: "Category", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "product_id", label: "Product ID", type: "number", defaultVisible: false, filterable: true },
      { key: "product_code", label: "Product Code", type: "string", defaultVisible: false, filterable: true },
      { key: "product_name", label: "Product Name", type: "string", defaultVisible: false, filterable: true },
      { key: "account_code", label: "PMS Account", type: "string", defaultVisible: false, filterable: true, groupable: true },
      { key: "account_group_1", label: "Account Group 1 (Dept)", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "account_group_2", label: "Account Group 2 (Type)", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "account_group_3", label: "Account Group 3 (Bucket)", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "product_all_types", label: "Account / Product Types", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "reservation_id", label: "Reservation ID", type: "number", defaultVisible: false, filterable: true },
    ],
  },

  night_audit: {
    key: "night_audit",
    name: "Night Audit Report",
    shortName: "Night Audit",
    description:
      "Complete dynamic Night Audit summary with 12 KPI metrics, Room Availability chart, Daily Statistics, Cashier & Deposits by payment method, Item Sales, and all 5 guest movement lists.",
    defaultDateField: "audit_date",
    dateFields: [{ key: "audit_date", label: "Audit Business Date" }],
    fields: [
      { key: "section", label: "Section", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "audit_date", label: "Audit Date", type: "date", defaultVisible: false, filterable: true },
      { key: "stat_label", label: "Type / Item", type: "string", defaultVisible: false, filterable: true },
      { key: "firstname", label: "First Name", type: "string", defaultVisible: true, filterable: true },
      { key: "lastname", label: "Last Name", type: "string", defaultVisible: true, filterable: true },
      { key: "roomtype", label: "Room Type", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "id_type", label: "ID Type", type: "string", defaultVisible: false, filterable: true },
      { key: "id_no", label: "ID No", type: "string", defaultVisible: false, filterable: true },
      { key: "roomno", label: "Room", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "total_amount", label: "Total", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "rate", label: "Rate", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "occupancy", label: "Occ.", type: "number", defaultVisible: true, aggregatable: true },
      { key: "cindate", label: "Arrival", type: "date", defaultVisible: true, filterable: true },
      { key: "coutdate", label: "Departure", type: "date", defaultVisible: true, filterable: true },
      { key: "source", label: "Source", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "payment_method", label: "Payment Method", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "product", label: "Product / Item", type: "string", defaultVisible: false, filterable: true },
      { key: "category_name", label: "Category", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "account_group_1", label: "Account Group 1 (Dept)", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "account_group_2", label: "Account Group 2 (Type)", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "account_group_3", label: "Account Group 3 (Bucket)", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "product_all_types", label: "Account / Product Types", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "qty", label: "Qty", type: "number", defaultVisible: false, aggregatable: true },
      { key: "amount", label: "Amount", type: "currency", defaultVisible: false, aggregatable: true },
      { key: "nights", label: "Nights", type: "number", defaultVisible: false, aggregatable: true },
      { key: "room_capacity", label: "Total Rooms", type: "number", defaultVisible: false },
      { key: "rented_rooms", label: "Rented Rooms", type: "number", defaultVisible: false },
      { key: "blocked_rooms", label: "Blocked Rooms", type: "number", defaultVisible: false },
      { key: "available_rooms", label: "Available Rooms", type: "number", defaultVisible: false },
      { key: "room_nights_cap", label: "Room x Nights", type: "number", defaultVisible: false },
      { key: "in_house_count", label: "In House", type: "number", defaultVisible: false },
      { key: "arrivals_count", label: "Arrivals", type: "number", defaultVisible: false },
      { key: "departures_count", label: "Departures", type: "number", defaultVisible: false },
      { key: "total_revenue", label: "Revenue", type: "currency", defaultVisible: false },
      { key: "room_charges", label: "Room Charges", type: "currency", defaultVisible: false },
      { key: "adr", label: "ADR", type: "currency", defaultVisible: false },
      { key: "revpar", label: "REVPAR", type: "currency", defaultVisible: false },
      { key: "cancel_noshow_count", label: "Cancel/NoShow Count", type: "number", defaultVisible: false },
      { key: "cancel_noshow_rev", label: "Cancel/NoShow Rev.", type: "currency", defaultVisible: false },
      { key: "new_res_count", label: "New Res. Count", type: "number", defaultVisible: false },
      { key: "new_res_rev", label: "New Res. Revenue", type: "currency", defaultVisible: false },
      { key: "period_start", label: "Period Start", type: "date", defaultVisible: false },
      { key: "period_end", label: "Period End", type: "date", defaultVisible: false },
      { key: "period_nights", label: "Period Nights", type: "number", defaultVisible: false },
      { key: "reservation_id", label: "Reservation ID", type: "number", defaultVisible: false, filterable: true },
      { key: "state_label", label: "Status", type: "badge", defaultVisible: false, filterable: true, groupable: true },
    ],
  },

  breakfast_breakdown: {
    key: "breakfast_breakdown",
    name: "List Breakfast Breakdown",
    shortName: "Breakfast",
    description:
      "Daily kitchen & restaurant breakfast sheet showing every room, guest name, Real of Pax (Adult / Kid), Breakfast Include (Adult / Kid), Nationality, Company/Source, promo remark, and Check-out date.",
    defaultDateField: "breakfast_date",
    dateFields: [{ key: "breakfast_date", label: "Breakfast Date" }],
    fields: [
      { key: "breakfast_date", label: "Breakfast Date", type: "date", defaultVisible: false, filterable: true },
      { key: "guest_name", label: "Name", type: "string", defaultVisible: true, filterable: true },
      { key: "roomno", label: "Room Nº", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "real_adult", label: "Real Adult", type: "number", defaultVisible: true, aggregatable: true },
      { key: "real_kid", label: "Real Kid", type: "number", defaultVisible: true, aggregatable: true },
      { key: "bf_adult", label: "BF Include Adult", type: "number", defaultVisible: true, aggregatable: true },
      { key: "bf_kid", label: "BF Include Kid", type: "number", defaultVisible: true, aggregatable: true },
      { key: "nationality", label: "Nationality", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "company", label: "Company", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "promo_note", label: "F&B / Promo Note", type: "string", defaultVisible: false, filterable: true },
      { key: "coutdate", label: "Checking Out", type: "date", defaultVisible: true, filterable: true },
      { key: "cindate", label: "Check-in", type: "date", defaultVisible: false, filterable: true },
      { key: "is_checking_out", label: "Checking Out Today", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "is_occupied", label: "Occupied", type: "boolean", defaultVisible: false, filterable: true, groupable: true },
      { key: "breakfast_status", label: "BF Status", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "roomtype", label: "Room Type", type: "badge", defaultVisible: false, filterable: true, groupable: true },
      { key: "reservation_id", label: "Reservation ID", type: "number", defaultVisible: false, filterable: true },
      { key: "usernote", label: "Reservation Notes", type: "string", defaultVisible: false, filterable: true },
    ],
  },

  revenue_analysis: {
    key: "revenue_analysis",
    name: "Revenue Analysis",
    shortName: "Revenue Analysis",
    description:
      "Room Type Analysis and Daily Analysis showing Total Room, Rented, Available (Total Room - Rented), Revenue, ADR, Occupancy %, and RevPAR.",
    defaultDateField: "date",
    dateFields: [{ key: "date", label: "Stay Date" }],
    fields: [
      { key: "section", label: "Section", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "room_type", label: "Room Type", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "date", label: "Date", type: "date", defaultVisible: true, filterable: true },
      { key: "day_name", label: "Day", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "total_room", label: "Total Room", type: "number", defaultVisible: true, aggregatable: true },
      { key: "rented", label: "Rented", type: "number", defaultVisible: true, aggregatable: true },
      { key: "available", label: "Available", type: "number", defaultVisible: true, aggregatable: true },
      { key: "revenue", label: "Revenue", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "adr", label: "ADR", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "ocp", label: "Ocp %", type: "number", defaultVisible: true, aggregatable: true },
      { key: "revpar", label: "RevPAR", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "rooms_count", label: "Physical Rooms", type: "number", defaultVisible: false },
      { key: "nights", label: "Nights", type: "number", defaultVisible: false },
      { key: "period_start", label: "Starting Date", type: "date", defaultVisible: false },
      { key: "period_end", label: "Ending Date", type: "date", defaultVisible: false },
      { key: "physical_rooms", label: "Total Hotel Rooms", type: "number", defaultVisible: false },
    ],
  },

  history_forecast: {
    key: "history_forecast",
    name: "History and Forecast",
    shortName: "History & Forecast",
    description:
      "Daily past History vs future Forecast showing Occupied Rooms, Arrivals, Departures, Individual vs Group segments, Comp, House Use, Occupancy %, Net Room Revenue, ADR, Day Use, No-Show, Out-of-Order (OOO), and Guests.",
    defaultDateField: "date",
    dateFields: [{ key: "date", label: "Stay Date" }],
    fields: [
      { key: "section", label: "Section", type: "badge", defaultVisible: true, filterable: true, groupable: true },
      { key: "date", label: "Date", type: "date", defaultVisible: true, filterable: true },
      { key: "day_name", label: "Day", type: "string", defaultVisible: true, filterable: true, groupable: true },
      { key: "total_occ", label: "Total Occ.", type: "number", defaultVisible: true, aggregatable: true },
      { key: "arr_rooms", label: "Arr. Rooms", type: "number", defaultVisible: true, aggregatable: true },
      { key: "comp_rooms", label: "Comp. Rooms", type: "number", defaultVisible: true, aggregatable: true },
      { key: "house_use", label: "House Use", type: "number", defaultVisible: true, aggregatable: true },
      { key: "deduct_indiv", label: "Deduct Indiv.", type: "number", defaultVisible: true, aggregatable: true },
      { key: "non_ded_indiv", label: "Non-Ded. Indiv.", type: "number", defaultVisible: true, aggregatable: true },
      { key: "deduct_group", label: "Deduct Group", type: "number", defaultVisible: true, aggregatable: true },
      { key: "non_ded_group", label: "Non-Ded. Group", type: "number", defaultVisible: true, aggregatable: true },
      { key: "occ_pct", label: "Occ.%", type: "number", defaultVisible: true, aggregatable: true },
      { key: "room_revenue", label: "Room Revenue", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "adr", label: "Average Rate", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "dep_rooms", label: "Dep. Rooms", type: "number", defaultVisible: true, aggregatable: true },
      { key: "day_use_rooms", label: "Day Use Rooms", type: "number", defaultVisible: true, aggregatable: true },
      { key: "no_show_rooms", label: "No Show Rooms", type: "number", defaultVisible: true, aggregatable: true },
      { key: "ooo_rooms", label: "OOO Rooms", type: "number", defaultVisible: true, aggregatable: true },
      { key: "adl_chl", label: "Adl. & Chl.", type: "number", defaultVisible: true, aggregatable: true },
      { key: "available_rooms", label: "Avail. Rooms (Excl. OOO)", type: "number", defaultVisible: false },
      { key: "physical_rooms", label: "Physical Rooms", type: "number", defaultVisible: false },
      { key: "today_ymd", label: "Report Date", type: "date", defaultVisible: false },
      { key: "period_start", label: "From Date", type: "date", defaultVisible: false },
      { key: "period_end", label: "To Date", type: "date", defaultVisible: false },
      { key: "nights", label: "Nights", type: "number", defaultVisible: false },
    ],
  },
};

export const DATASET_LIST: DatasetDefinition[] = Object.values(DATASET_DEFINITIONS);
export const RAW_DATASET_LIST: DatasetDefinition[] = RAW_DATASET_KEYS.map(
  (k) => DATASET_DEFINITIONS[k]
);

function stripPrefix(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    const cleanKey = k.startsWith("d.") ? k.slice(2) : k;
    out[cleanKey] = v;
  }
  return out;
}

function num(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "string") {
    const parsed = Number(val.replace(/,/g, "").trim());
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function str(val: unknown): string {
  if (val === null || val === undefined) return "";
  return String(val).trim();
}

function staffName(userStr: unknown): string {
  const s = str(userStr);
  if (!s) return "—";
  const atIdx = s.indexOf("@");
  return atIdx > 0 ? s.slice(0, atIdx) : s;
}

function safeParseJsonObj(raw: unknown): Record<string, unknown> {
  if (typeof raw !== "string" || !raw.trim().startsWith("{")) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function getResStateLabel(state: number): string {
  switch (state) {
    case 0:
      return "0 · Reserved / Pending";
    case 1:
      return "1 · Checked-In";
    case 2:
      return "2 · Checked-Out";
    case 3:
      return "3 · Blocked / OOO";
    case 4:
      return "4 · No-Show";
    case 5:
      return "5 · Cancelled / Closed";
    default:
      return String(state);
  }
}

function getChargeCategory(typeofcharge: string): string {
  const k = typeofcharge.toLowerCase();
  if (k.includes("tax")) return "Tax & Service";
  if (k === "roomrates" || k.includes("roomrate")) return "Room Revenue";
  if (k === "folios" || k.includes("folio")) return "POS / Folio Sales";
  if (k === "addons" || k.includes("addon")) return "Add-ons & Adjustments";
  return "Other Charges";
}

function getBalanceStatus(balance: number): string {
  if (balance > 0.005) return "Balance Due";
  if (balance < -0.005) return "Credit / Overpaid";
  return "Settled";
}

function isCreditCardPayment(
  paytype: string,
  creditcard: string,
  creditcardId: unknown
): boolean {
  if (creditcardId !== null && creditcardId !== undefined && Number(creditcardId) > 0) {
    return true;
  }
  if (creditcard.trim() !== "") return true;
  return /card|visa|master|amex/i.test(paytype);
}

function isDepositPayment(
  deposit: number,
  description: string,
  paymenttype: string
): boolean {
  return (
    deposit !== 0 ||
    /deposit/i.test(description) ||
    /deposit/i.test(paymenttype)
  );
}

function isDiscountRecord(
  amount: number,
  product: string,
  description: string,
  usernote: string
): boolean {
  return (
    amount < 0 ||
    /discount|adjust|rebate|comp/i.test(product) ||
    /discount/i.test(description) ||
    /discount/i.test(usernote)
  );
}

function isCityLedgerRecord(
  partyId: number,
  whopays: string,
  paymenttype: string,
  paytype: string,
  source: string
): boolean {
  const pt = paymenttype.toLowerCase();
  const pm = paytype.toLowerCase();
  const src = source.toLowerCase();
  return (
    partyId > 0 ||
    whopays.toLowerCase() === "party" ||
    pt.includes("party") ||
    pm.includes("direct bill") ||
    src.startsWith("party ")
  );
}

function withExtraRawFields(
  rawStripped: Record<string, unknown>,
  normalized: NormalizedRow
): NormalizedRow {
  for (const [k, v] of Object.entries(rawStripped)) {
    if (k in normalized) continue;
    if (v === null || v === undefined) {
      normalized[k] = null;
    } else if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      normalized[k] = v;
    } else {
      normalized[k] = JSON.stringify(v);
    }
  }
  return normalized;
}

export function inferFieldSourceGroup(dataset: DatasetKey, key: string): string {
  if (key.startsWith("calc_")) return "Calculated";
  if (dataset === "paymentsdb") return "Funds";
  if (dataset === "reservationdetaileddb") return "Reservations";
  if (dataset === "FullProductList") return "Products";
  if (dataset === "chargesdb") return "Charges";
  if (dataset === "shift_activations") return "Shifts";
  if (dataset === "pos_checks") return "POS Checks";
  if (dataset === "night_audit") return "Night Audit";
  if (dataset === "breakfast_breakdown") return "Breakfast";
  if (dataset === "revenue_analysis") return "Revenue Analysis";
  if (dataset === "history_forecast") return "History & Forecast";

  if (dataset === "combined_daily") {
    if (
      key.includes("cash") ||
      key.includes("card") ||
      key.includes("collect") ||
      key.includes("deposit") ||
      key === "withdrawals" ||
      key === "other_collected"
    ) {
      return "Funds";
    }
    if (
      key.includes("revenue") ||
      key.includes("charges") ||
      key === "addons_adjustments" ||
      key === "adr_estimate"
    ) {
      return "Charges";
    }
    if (
      key.includes("rooms") ||
      key === "arrivals" ||
      key === "departures" ||
      key === "stayovers" ||
      key === "adults" ||
      key === "children" ||
      key === "total_guests" ||
      key === "cancellations_noshows" ||
      key === "new_reservations"
    ) {
      return "Reservations";
    }
    return "Core";
  }

  // Combined datasets grouping by domain
  if (
    key.startsWith("shift") ||
    key === "tx_count" ||
    key === "net_cashflow" ||
    key === "reservations_touched" ||
    key === "startedat" ||
    key === "started_day" ||
    key === "active"
  ) {
    return "Shifts";
  }
  if (
    key.startsWith("pay") ||
    key.startsWith("creditcard") ||
    key === "collect" ||
    key === "deposit" ||
    key === "withdraw" ||
    key === "added" ||
    key === "net_cash_flow" ||
    key === "net_paid" ||
    key === "total_collect" ||
    key === "total_collected" ||
    key === "total_deposit" ||
    key === "total_deposits" ||
    key === "total_withdraw" ||
    key === "total_withdrawals" ||
    key === "description" ||
    key === "is_credit_card" ||
    key === "is_deposit_tx" ||
    key === "has_deposit"
  ) {
    return "Funds";
  }
  if (
    key.startsWith("product") ||
    key.startsWith("category") ||
    key.startsWith("pos_") ||
    key.startsWith("tax_") ||
    key.startsWith("price_") ||
    key === "percentage_tax_rate" ||
    key === "account_code" ||
    key === "custom_product" ||
    key === "toppings"
  ) {
    return "Products";
  }
  if (
    key.startsWith("charge") ||
    key.startsWith("folio") ||
    key.startsWith("reservationaddon") ||
    key.startsWith("reservationdailyrate") ||
    key === "qty" ||
    key === "tax" ||
    key === "whopays" ||
    key === "room_charges" ||
    key === "tax_charges" ||
    key === "other_charges" ||
    key === "total_charges" ||
    key === "is_discount"
  ) {
    return "Charges";
  }
  if (
    key.startsWith("res_") ||
    key.startsWith("room") ||
    key.startsWith("balance") ||
    key === "has_balance" ||
    key === "state_label" ||
    key === "reservation_id" ||
    key === "guest_name" ||
    key === "firstname" ||
    key === "lastname" ||
    key === "cindate" ||
    key === "coutdate" ||
    key === "nights" ||
    key === "country" ||
    key === "source" ||
    key === "phone" ||
    key === "email" ||
    key === "gender" ||
    key === "dateofbirth" ||
    key === "nadult" ||
    key === "nchild" ||
    key === "total_guests" ||
    key === "avg_rate" ||
    key === "est_room_total" ||
    key === "state" ||
    key === "party" ||
    key === "party_id" ||
    key === "usernote" ||
    key === "account_scope"
  ) {
    return "Reservations";
  }
  return "Core";
}

function humanizeKey(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function inferColumnTypeFromValues(values: unknown[]): ColumnType {
  const nonEmpty = values.filter(
    (v) => v !== null && v !== undefined && String(v).trim() !== ""
  );
  if (nonEmpty.length === 0) return "string";
  if (nonEmpty.every((v) => typeof v === "boolean")) return "boolean";
  if (nonEmpty.every((v) => typeof v === "number" && Number.isFinite(v))) return "number";
  if (
    nonEmpty.every(
      (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.trim())
    )
  ) {
    return "date";
  }
  if (
    nonEmpty.every(
      (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(v.trim())
    )
  ) {
    return "datetime";
  }
  return "string";
}

const FIVE_DB_MERGE_SPECS: {
  dataset: RawDatasetKey;
  group: string;
  prefix: string;
}[] = [
  { dataset: "paymentsdb", group: "Funds", prefix: "pay_" },
  { dataset: "reservationdetaileddb", group: "Reservations", prefix: "res_" },
  { dataset: "chargesdb", group: "Charges", prefix: "chg_" },
  { dataset: "FullProductList", group: "Products", prefix: "prod_" },
  { dataset: "shift_activations", group: "Shifts", prefix: "shift_" },
];

/**
 * Resolves a unique key for a raw database field inside a combined dataset
 * so zero variables from any of the 5 InnGenius databases are ever hidden or collided.
 */
function resolveMergedFieldKey(
  baseKey: string,
  prefix: string,
  taken: Set<string>
): string {
  if (!taken.has(baseKey)) return baseKey;
  const prefixed = `${prefix}${baseKey}`;
  return prefixed;
}

/**
 * Merges static dataset schema with ALL variables from all 5 InnGenius databases
 * (on combined datasets) plus any extra keys discovered dynamically from live PMS rows.
 */
export function buildDynamicDatasetDefinition(
  baseDef: DatasetDefinition,
  liveRows: NormalizedRow[]
): DatasetDefinition {
  const knownKeys = new Set(baseDef.fields.map((f) => f.key));
  const taggedFields: DatasetFieldDef[] = baseDef.fields.map((f) => ({
    ...f,
    sourceGroup: f.sourceGroup || inferFieldSourceGroup(baseDef.key, f.key),
  }));
  const dateFields = [...baseDef.dateFields];
  const knownDateKeys = new Set(dateFields.map((d) => d.key));

  // For pos_checks (and any combined view), always expose every variable of all 5 raw DBs
  if (isCombinedDataset(baseDef.key)) {
    const baseTaken = new Set(baseDef.fields.map((f) => f.key));
    for (const spec of FIVE_DB_MERGE_SPECS) {
      const rawDef = DATASET_DEFINITIONS[spec.dataset];
      for (const rf of rawDef.fields) {
        // Avoid adding exact duplicate when already defined on baseDef or earlier raw DB
        const rawGroup = rf.sourceGroup || spec.group;
        if (
          baseDef.key === "pos_checks" ||
          baseDef.key === "night_audit" ||
          baseDef.key === "breakfast_breakdown"
        ) {
          const alreadyExactSame = taggedFields.some(
            (existing) => existing.key === rf.key && existing.sourceGroup === spec.group
          );
          if (alreadyExactSame) continue;
          const mergedKey = resolveMergedFieldKey(rf.key, spec.prefix, knownKeys);
          if (!knownKeys.has(mergedKey)) {
            knownKeys.add(mergedKey);
            taggedFields.push({
              ...rf,
              key: mergedKey,
              defaultVisible: false,
              sourceGroup: spec.group,
            });
            if (
              (rf.type === "date" || rf.type === "datetime") &&
              !knownDateKeys.has(mergedKey)
            ) {
              knownDateKeys.add(mergedKey);
              dateFields.push({ key: mergedKey, label: `${rf.label} (${spec.group})` });
            }
          }
        } else if (!knownKeys.has(rf.key) && !baseTaken.has(rf.key)) {
          knownKeys.add(rf.key);
          taggedFields.push({
            ...rf,
            defaultVisible: false,
            sourceGroup: rawGroup === "Core" ? spec.group : rawGroup,
          });
        }
      }
    }
  }

  if (liveRows.length > 0) {
    const sample = liveRows.slice(0, 50);
    const extraKeys = new Set<string>();
    for (const row of sample) {
      for (const k of Object.keys(row)) {
        if (!knownKeys.has(k) && !k.startsWith("calc_")) {
          extraKeys.add(k);
        }
      }
    }
    for (const key of Array.from(extraKeys).sort()) {
      const vals = sample.map((r) => r[key]);
      const inferredType = inferColumnTypeFromValues(vals);
      const label = humanizeKey(key);
      const inferredGroup = key.startsWith("pay_")
        ? "Funds"
        : key.startsWith("res_")
          ? "Reservations"
          : key.startsWith("chg_")
            ? "Charges"
            : key.startsWith("prod_")
              ? "Products"
              : key.startsWith("shift_")
                ? "Shifts"
                : "Discovered";
      taggedFields.push({
        key,
        label,
        type: inferredType,
        sourceGroup: inferredGroup,
        defaultVisible: false,
        filterable: true,
        groupable:
          inferredType === "string" ||
          inferredType === "date" ||
          inferredType === "boolean",
        aggregatable: inferredType === "number",
      });
      if (
        (inferredType === "date" || inferredType === "datetime") &&
        !knownDateKeys.has(key)
      ) {
        knownDateKeys.add(key);
        dateFields.push({ key, label });
      }
    }
  }

  return {
    ...baseDef,
    dateFields,
    fields: taggedFields,
  };
}

export function normalizeDatasetRows(
  dataset: DatasetKey,
  rawItems: Record<string, unknown>[]
): NormalizedRow[] {
  return rawItems.map((item): NormalizedRow => {
    const d = stripPrefix(item);

    switch (dataset) {
      case "paymentsdb": {
        const collect = num(d.collect);
        const deposit = num(d.deposit);
        const withdraw = num(d.withdraw);
        const added = num(d.added);
        const dateStr = str(d.date);
        const paymenttype = str(d.paymenttype);
        const paytype = str(d.paytype) || "Unspecified";
        const creditcard = str(d.creditcard);
        const description = str(d.description);
        const source = str(d.source);
        const partyId = num(d.party_id);
        return withExtraRawFields(d, {
          id: num(d.id),
          date: dateStr,
          date_day: extractYmd(dateStr) ?? "",
          paymenttype,
          paytype,
          creditcard,
          guestname: str(d.guestname),
          room: str(d.room) || "-",
          collect,
          deposit,
          withdraw,
          added,
          net_amount: Number((collect + deposit - withdraw).toFixed(2)),
          source,
          description,
          staff_user: staffName(d.usercreated),
          usercreated: str(d.usercreated),
          shift_id: num(d.shift_id),
          paytype_id: num(d.paytype_id),
          creditcard_id:
            d.creditcard_id === null || d.creditcard_id === undefined
              ? null
              : num(d.creditcard_id),
          reservation_id: num(d.reservation_id),
          party_id: partyId,
          folio_id: num(d.folio_id),
          is_credit_card: isCreditCardPayment(paytype, creditcard, d.creditcard_id),
          is_deposit_tx: isDepositPayment(deposit, description, paymenttype),
          account_scope: isCityLedgerRecord(
            partyId,
            "",
            paymenttype,
            paytype,
            source
          )
            ? "City Ledger / Party"
            : "Guest Folio",
        });
      }

      case "reservationdetaileddb": {
        const first = str(d.firstname);
        const last = str(d.lastname);
        const guestName =
          first && last && first.toLowerCase() !== last.toLowerCase()
            ? `${first} ${last}`
            : first || last || "Guest";
        const cindate = extractYmd(str(d.cindate)) ?? str(d.cindate);
        const coutdate = extractYmd(str(d.coutdate)) ?? str(d.coutdate);
        const nightsRaw = diffDaysYmd(cindate, coutdate);
        const nights = nightsRaw !== null && nightsRaw > 0 ? nightsRaw : 1;
        const avgRate = Number(num(d.avg_rate).toFixed(2));
        const nadult = num(d.nadult);
        const nchild = num(d.nchild);
        const balance = Number(num(d.balance).toFixed(2));
        const stateCode = num(d.state);
        return withExtraRawFields(d, {
          id: num(d.id),
          cindate,
          coutdate,
          nights,
          roomno: str(d.roomno) || "-",
          roomtype: str(d.roomtype) || "Unassigned",
          guest_name: guestName,
          firstname: first,
          lastname: last,
          country: str(d.country) || "Unknown",
          source: str(d.source) || "Direct",
          avg_rate: avgRate,
          est_room_total: Number((avgRate * nights).toFixed(2)),
          payments: Number(num(d.payments).toFixed(2)),
          balance,
          balance_status: getBalanceStatus(balance),
          has_balance: balance > 0.005,
          state: stateCode,
          state_label: getResStateLabel(stateCode),
          nadult,
          nchild,
          total_guests: nadult + nchild,
          phone: str(d.phone),
          email: str(d.email),
          gender: str(d.gender),
          dateofbirth: str(d.dateofbirth),
          party: str(d.party),
          roomassigned: str(d.roomassigned),
          staff_user: staffName(d.usercreated),
          usercreated: str(d.usercreated),
          created_day: extractYmd(str(d.datecreated)) ?? "",
          datecreated: str(d.datecreated),
          usernote: str(d.usernote),
        });
      }

      case "FullProductList": {
        const prodJson = safeParseJsonObj(d.product_json);
        const posJson = safeParseJsonObj(d.pos_point_json);
        const happyHours = Array.isArray(posJson.happyHour)
          ? posJson.happyHour.length
          : 0;

        // Parse InnGenius toppings JSON into clean readable summary, groups & count
        const toppingsObj = safeParseJsonObj(d.toppings);
        const rawToppings = Array.isArray(toppingsObj.toppings)
          ? (toppingsObj.toppings as Record<string, unknown>[])
          : [];
        const toppingLabels: string[] = [];
        const toppingGroupSet = new Set<string>();
        for (const t of rawToppings) {
          const tName = str(t.name);
          if (!tName) continue;
          const tPrice = num(t.price);
          const tGroup = str(t.group);
          if (tGroup && tGroup.toLowerCase() !== "default") {
            toppingGroupSet.add(tGroup);
          }
          const prefix =
            tGroup && tGroup.toLowerCase() !== "default" ? `${tGroup}: ` : "";
          const priceSuffix = tPrice > 0 ? ` (+$${tPrice.toFixed(2)})` : "";
          toppingLabels.push(`${prefix}${tName}${priceSuffix}`);
        }
        const toppingsSummary = toppingLabels.join(", ");
        const toppingsGroups = Array.from(toppingGroupSet).join(", ");
        const toppingsCount = rawToppings.length;

        // Split tax_names / tax_values / tax_types into Tax vs Service Charge
        const priceEx = Number(num(d.price_excluding_tax).toFixed(2));
        const rawTaxNames = str(d.tax_names)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const rawTaxValues = str(d.tax_values)
          .split(",")
          .map((s) => s.trim());
        const rawTaxTypes = str(d.tax_types)
          .split(",")
          .map((s) => s.trim());

        let taxOnlyRate = 0;
        let taxOnlyAmt = 0;
        const taxOnlyParts: string[] = [];
        let svcRate = 0;
        let svcAmt = 0;
        const svcParts: string[] = [];

        for (let i = 0; i < rawTaxNames.length; i++) {
          const label = rawTaxNames[i];
          const val = num(rawTaxValues[i]);
          const isFixed = rawTaxTypes[i] === "1";
          const isSvc = /service|svc/i.test(label);
          const partLabel = isFixed
            ? `${label} ($${val.toFixed(2)})`
            : `${label} (${Number(val.toFixed(2))}%)`;
          const partAmt = isFixed ? val : (priceEx * val) / 100;
          if (isSvc) {
            if (!isFixed) svcRate += val;
            svcAmt += partAmt;
            svcParts.push(partLabel);
          } else {
            if (!isFixed) taxOnlyRate += val;
            taxOnlyAmt += partAmt;
            taxOnlyParts.push(partLabel);
          }
        }

        return withExtraRawFields(d, {
          product_id: num(d.product_id),
          product_code: str(d.product_code),
          product_name: str(d.product_name),
          category_id: num(d.category_id),
          category_name: str(d.category_name) || "Uncategorized",
          category_enabled: Boolean(d.category_enabled),
          category_discountable: Boolean(d.category_discountable),
          category_display_order: num(d.category_display_order),
          category_kitchen_printer: str(d.category_kitchen_printer),
          category_json: str(d.category_json),
          pos_point_id: num(d.pos_point_id),
          pos_point_name: str(d.pos_point_name) || "General",
          pos_point_enabled: Boolean(d.pos_point_enabled),
          pos_point_type: num(d.pos_point_type),
          pos_point_separate: Boolean(d.pos_point_separate),
          pos_point_json: str(d.pos_point_json),
          account_code: str(d.account_code),
          price_excluding_tax: priceEx,
          tax_only_label: taxOnlyParts.join(", ") || "None",
          tax_only_rate: Number(taxOnlyRate.toFixed(2)),
          tax_only_amount: Number(taxOnlyAmt.toFixed(2)),
          service_charge_label: svcParts.join(", ") || "None",
          service_charge_rate: Number(svcRate.toFixed(2)),
          service_charge_amount: Number(svcAmt.toFixed(2)),
          price_including_percentage_tax: Number(
            num(d.price_including_percentage_tax).toFixed(2)
          ),
          percentage_tax_rate: Number(num(d.percentage_tax_rate).toFixed(2)),
          tax_ids: str(d.tax_ids),
          tax_names: str(d.tax_names),
          tax_values: str(d.tax_values),
          tax_types: str(d.tax_types),
          toppings_summary: toppingsSummary,
          toppings_groups: toppingsGroups,
          toppings_count: toppingsCount,
          has_toppings: toppingsCount > 0,
          product_enabled: Boolean(d.product_enabled),
          custom_product: Boolean(d.custom_product),
          toppings: str(d.toppings),
          product_json: str(d.product_json),
          modified_day: extractYmd(str(d.product_last_modified_date)) ?? "",
          product_last_modified_date: str(d.product_last_modified_date),
          created_day: extractYmd(str(d.product_date_created)) ?? "",
          product_date_created: str(d.product_date_created),
          product_created_by: str(d.product_created_by),
          product_last_modified_by: str(d.product_last_modified_by),
          product_item_type: str(prodJson.type),
          product_service_type: str(prodJson.serviceType),
          product_service_categories: str(prodJson.serviceCategories),
          pos_ticket_print_size: str(posJson.ticketPrintSize),
          pos_use_payment_gateway: Boolean(posJson.usePaymentGateway),
          pos_happy_hour_count: happyHours,
        });
      }

      case "chargesdb": {
        const chargedate = extractYmd(str(d.chargedate)) ?? str(d.chargedate);
        const typeofcharge = str(d.typeofcharge) || "charge";
        const product = str(d.product) || "Unspecified";
        const whopays = str(d.whopays) || "guest";
        const amount = Number(num(d.amount).toFixed(4));
        const partyId = num(d.party_id);
        return withExtraRawFields(d, {
          id: num(d.id),
          chargedate,
          typeofcharge,
          product,
          tax: str(d.tax) || "None",
          whopays,
          qty: Number(num(d.qty).toFixed(2)),
          amount,
          cindate: extractYmd(str(d.cindate)) ?? str(d.cindate),
          coutdate: extractYmd(str(d.coutdate)) ?? str(d.coutdate),
          staff_user: staffName(d.usercreated),
          usercreated: str(d.usercreated),
          reservation_id: num(d.reservation_id),
          folio_id: num(d.folio_id),
          folioitem_id: num(d.folioitem_id),
          reservationaddon_id: num(d.reservationaddon_id),
          reservationdailyrate_id: num(d.reservationdailyrate_id),
          party_id: partyId,
          created_day: extractYmd(str(d.datecreated)) ?? "",
          datecreated: str(d.datecreated),
          charge_category: getChargeCategory(typeofcharge),
          account_scope: isCityLedgerRecord(partyId, whopays, "", "", "")
            ? "City Ledger / Party"
            : "Guest Folio",
          is_discount: isDiscountRecord(amount, product, "", ""),
        });
      }

      case "shift_activations": {
        const startedat = str(d.startedat);
        return withExtraRawFields(d, {
          id: num(d.id),
          shiftname: str(d.shiftname) || "Shift",
          active: Boolean(d.active),
          startedat,
          started_day: extractYmd(startedat) ?? "",
          lastmodifieddate: str(d.lastmodifieddate),
          staff_user: staffName(d.usercreated),
          usercreated: str(d.usercreated),
          lastmodifieduser: str(d.lastmodifieduser),
          dateCreated: str(d.dateCreated),
          created_day: extractYmd(str(d.dateCreated)) ?? "",
        });
      }

      default:
        return withExtraRawFields(d, {});
    }
  });
}

export function buildCombinedLedgerRows(input: {
  payments: NormalizedRow[];
  charges: NormalizedRow[];
  reservations: NormalizedRow[];
  shifts: NormalizedRow[];
  products: NormalizedRow[];
}): NormalizedRow[] {
  const resById = new Map<number, NormalizedRow>();
  for (const r of input.reservations) {
    const id = Number(r.id);
    if (id > 0) resById.set(id, r);
  }

  const shiftById = new Map<number, NormalizedRow>();
  for (const s of input.shifts) {
    const id = Number(s.id);
    if (id > 0) shiftById.set(id, s);
  }

  const prodsByName = new Map<string, NormalizedRow[]>();
  for (const p of input.products) {
    const name = String(p.product_name ?? "").trim().toLowerCase();
    if (!name) continue;
    const list = prodsByName.get(name) ?? [];
    list.push(p);
    prodsByName.set(name, list);
  }

  const pickBestProduct = (
    nameKey: string,
    chargeAmt: number,
    chargeQty: number
  ): NormalizedRow | undefined => {
    const candidates = prodsByName.get(nameKey);
    if (!candidates || candidates.length === 0) return undefined;
    if (candidates.length === 1) return candidates[0];
    const qty = Math.abs(chargeQty) > 0 ? Math.abs(chargeQty) : 1;
    const unitPrice = Math.abs(chargeAmt) / qty;
    let best = candidates[0];
    let bestDiff = Number.POSITIVE_INFINITY;
    for (const c of candidates) {
      const px = Number(c.price_excluding_tax ?? 0);
      const pi = Number(c.price_including_percentage_tax ?? 0);
      const diff = Math.min(Math.abs(px - unitPrice), Math.abs(pi - unitPrice));
      if (diff < bestDiff) {
        bestDiff = diff;
        best = c;
      }
    }
    return best;
  };

  const knownPayKeys = new Set(
    DATASET_DEFINITIONS.paymentsdb.fields.map((f) => f.key)
  );
  const knownChargeKeys = new Set(
    DATASET_DEFINITIONS.chargesdb.fields.map((f) => f.key)
  );

  const combined: NormalizedRow[] = [];

  for (const p of input.payments) {
    const resId = Number(p.reservation_id) || 0;
    const shiftId = Number(p.shift_id) || 0;
    const res = resId > 0 ? resById.get(resId) : undefined;
    const shift = shiftId > 0 ? shiftById.get(shiftId) : undefined;

    const row: NormalizedRow = {
      entry_uid: `PAY-${p.id}`,
      entry_type: "Payment",
      activity_date: String(p.date_day ?? ""),
      activity_timestamp: String(p.date ?? ""),
      shift_id: shiftId,
      shiftname: shift ? String(shift.shiftname ?? "—") : "—",
      shift_active: shift ? Boolean(shift.active) : false,
      shift_started_day: shift ? String(shift.started_day ?? "") : "",
      reservation_id: resId,
      guest_name:
        String(res?.guest_name || p.guestname || "").trim() || "Walk-in / Party",
      roomno: String(res?.roomno || p.room || "-"),
      roomtype: String(res?.roomtype || "—"),
      source: String(res?.source || p.source || "Direct"),
      country: String(res?.country || "—"),
      cindate: String(res?.cindate || ""),
      coutdate: String(res?.coutdate || ""),
      nights: res ? Number(res.nights ?? 0) : 0,
      paytype: String(p.paytype || "Unspecified"),
      paymenttype: String(p.paymenttype || "Payment"),
      product_name: "—",
      category_name: "Funds",
      pos_point_name: "Cashier",
      account_code: "FUNDS",
      tax: "—",
      whopays: "guest",
      qty: 0,
      charge_amount: 0,
      collect: Number(p.collect ?? 0),
      deposit: Number(p.deposit ?? 0),
      withdraw: Number(p.withdraw ?? 0),
      net_cash_flow: Number(p.net_amount ?? 0),
      res_balance: res ? Number(res.balance ?? 0) : 0,
      staff_user: String(p.staff_user || shift?.staff_user || "—"),
      usercreated: String(p.usercreated || ""),
      description: String(p.description || ""),
      shift_startedat: shift ? String(shift.startedat ?? "") : "",
      shift_dateCreated: shift ? String(shift.dateCreated ?? "") : "",
      shift_lastmodifieddate: shift ? String(shift.lastmodifieddate ?? "") : "",
      shift_usercreated: shift ? String(shift.usercreated ?? "") : "",
      shift_lastmodifieduser: shift ? String(shift.lastmodifieduser ?? "") : "",
      payment_id: Number(p.id ?? 0),
      payment_source: String(p.source || ""),
      payment_guestname: String(p.guestname || ""),
      charge_id: 0,
      paytype_id: Number(p.paytype_id ?? 0),
      creditcard_id: p.creditcard_id === null || p.creditcard_id === undefined ? null : Number(p.creditcard_id),
      creditcard: String(p.creditcard || ""),
      added: Number(p.added ?? 0),
      party_id: Number(p.party_id ?? 0),
      folio_id: Number(p.folio_id ?? 0),
      folioitem_id: 0,
      reservationaddon_id: 0,
      reservationdailyrate_id: 0,
      firstname: String(res?.firstname || ""),
      lastname: String(res?.lastname || ""),
      phone: String(res?.phone || ""),
      email: String(res?.email || ""),
      gender: String(res?.gender || ""),
      dateofbirth: String(res?.dateofbirth || ""),
      res_state: res ? Number(res.state ?? 0) : 0,
      nadult: res ? Number(res.nadult ?? 0) : 0,
      nchild: res ? Number(res.nchild ?? 0) : 0,
      total_guests: res ? Number(res.total_guests ?? 0) : 0,
      avg_rate: res ? Number(res.avg_rate ?? 0) : 0,
      res_est_room_total: res ? Number(res.est_room_total ?? 0) : 0,
      res_payments: res ? Number(res.payments ?? 0) : 0,
      party: String(res?.party || ""),
      roomassigned: String(res?.roomassigned || ""),
      res_datecreated: String(res?.datecreated || ""),
      res_created_day: String(res?.created_day || ""),
      res_usercreated: String(res?.usercreated || ""),
      usernote: String(res?.usernote || ""),
      product_id: 0,
      product_code: "",
      price_excluding_tax: 0,
      price_including_percentage_tax: 0,
      percentage_tax_rate: 0,
      tax_ids: "",
      tax_names: "",
      tax_values: "",
      tax_types: "",
      product_enabled: false,
      custom_product: false,
      toppings: "",
      product_json: "",
      product_date_created: "",
      product_last_modified_date: "",
      product_created_by: "",
      product_last_modified_by: "",
      category_id: 0,
      category_enabled: false,
      category_discountable: false,
      category_display_order: 0,
      category_kitchen_printer: "",
      category_json: "",
      pos_point_id: 0,
      pos_point_enabled: false,
      pos_point_type: 0,
      pos_point_separate: false,
      pos_point_json: "",
      product_item_type: "",
      product_service_type: "",
      product_service_categories: "",
      account_group_1: "",
      account_group_2: "",
      account_group_3: "",
      product_tags: "",
      product_all_types: "",
      pos_ticket_print_size: "",
      pos_use_payment_gateway: false,
      pos_happy_hour_count: 0,
      charge_category: "Funds Receipt",
      account_scope: String(
        p.account_scope ||
          (isCityLedgerRecord(
            Number(p.party_id) || 0,
            "",
            String(p.paymenttype || ""),
            String(p.paytype || ""),
            String(p.source || "")
          )
            ? "City Ledger / Party"
            : "Guest Folio")
      ),
      is_credit_card: Boolean(p.is_credit_card),
      is_deposit_tx: Boolean(p.is_deposit_tx),
      is_discount: Number(p.net_amount ?? 0) < 0 || /discount/i.test(String(res?.usernote || "")),
      state_label: res ? String(res.state_label || getResStateLabel(Number(res.state ?? 0))) : "—",
    };
    for (const [k, v] of Object.entries(p)) {
      if (!knownPayKeys.has(k) && !(k in row)) {
        row[k] = v;
      }
    }
    combined.push(row);
  }

  for (const c of input.charges) {
    const resId = Number(c.reservation_id) || 0;
    const res = resId > 0 ? resById.get(resId) : undefined;
    const productKey = String(c.product ?? "").trim().toLowerCase();
    const prod = productKey
      ? pickBestProduct(productKey, Number(c.amount ?? 0), Number(c.qty ?? 1))
      : undefined;

    const row: NormalizedRow = {
      entry_uid: `CHG-${c.id}`,
      entry_type: "Charge",
      activity_date: String(c.chargedate ?? ""),
      activity_timestamp: String(c.datecreated ?? c.chargedate ?? ""),
      shift_id: 0,
      shiftname: "—",
      shift_active: false,
      shift_started_day: "",
      reservation_id: resId,
      guest_name: String(res?.guest_name || "—"),
      roomno: String(res?.roomno || "-"),
      roomtype: String(res?.roomtype || "—"),
      source: String(res?.source || "—"),
      country: String(res?.country || "—"),
      cindate: String(res?.cindate || c.cindate || ""),
      coutdate: String(res?.coutdate || c.coutdate || ""),
      nights: res ? Number(res.nights ?? 0) : 0,
      paytype: "—",
      paymenttype: String(c.typeofcharge || "Charge"),
      product_name: String(c.product || "Unspecified"),
      category_name: String(prod?.category_name || "Room & Service"),
      pos_point_name: String(prod?.pos_point_name || "Front Desk"),
      account_code: String(prod?.account_code || ""),
      tax: String(c.tax || "None"),
      whopays: String(c.whopays || "guest"),
      qty: Number(c.qty ?? 0),
      charge_amount: Number(c.amount ?? 0),
      collect: 0,
      deposit: 0,
      withdraw: 0,
      net_cash_flow: 0,
      res_balance: res ? Number(res.balance ?? 0) : 0,
      staff_user: String(c.staff_user || "—"),
      usercreated: String(c.usercreated || ""),
      description: `${c.typeofcharge || "charge"} · ${c.product || ""}`.trim(),
      shift_startedat: "",
      shift_dateCreated: "",
      shift_lastmodifieddate: "",
      shift_usercreated: "",
      shift_lastmodifieduser: "",
      payment_id: 0,
      payment_source: "",
      payment_guestname: "",
      charge_id: Number(c.id ?? 0),
      paytype_id: 0,
      creditcard_id: null,
      creditcard: "",
      added: 0,
      party_id: Number(c.party_id ?? 0),
      folio_id: Number(c.folio_id ?? 0),
      folioitem_id: Number(c.folioitem_id ?? 0),
      reservationaddon_id: Number(c.reservationaddon_id ?? 0),
      reservationdailyrate_id: Number(c.reservationdailyrate_id ?? 0),
      firstname: String(res?.firstname || ""),
      lastname: String(res?.lastname || ""),
      phone: String(res?.phone || ""),
      email: String(res?.email || ""),
      gender: String(res?.gender || ""),
      dateofbirth: String(res?.dateofbirth || ""),
      res_state: res ? Number(res.state ?? 0) : 0,
      nadult: res ? Number(res.nadult ?? 0) : 0,
      nchild: res ? Number(res.nchild ?? 0) : 0,
      total_guests: res ? Number(res.total_guests ?? 0) : 0,
      avg_rate: res ? Number(res.avg_rate ?? 0) : 0,
      res_est_room_total: res ? Number(res.est_room_total ?? 0) : 0,
      res_payments: res ? Number(res.payments ?? 0) : 0,
      party: String(res?.party || ""),
      roomassigned: String(res?.roomassigned || ""),
      res_datecreated: String(res?.datecreated || ""),
      res_created_day: String(res?.created_day || ""),
      res_usercreated: String(res?.usercreated || ""),
      usernote: String(res?.usernote || ""),
      product_id: prod ? Number(prod.product_id ?? 0) : 0,
      product_code: String(prod?.product_code || ""),
      price_excluding_tax: prod ? Number(prod.price_excluding_tax ?? 0) : 0,
      price_including_percentage_tax: prod ? Number(prod.price_including_percentage_tax ?? 0) : 0,
      percentage_tax_rate: prod ? Number(prod.percentage_tax_rate ?? 0) : 0,
      tax_ids: String(prod?.tax_ids || ""),
      tax_names: String(prod?.tax_names || ""),
      tax_values: String(prod?.tax_values || ""),
      tax_types: String(prod?.tax_types || ""),
      product_enabled: prod ? Boolean(prod.product_enabled) : false,
      custom_product: prod ? Boolean(prod.custom_product) : false,
      toppings: String(prod?.toppings || ""),
      product_json: String(prod?.product_json || ""),
      product_date_created: String(prod?.product_date_created || ""),
      product_last_modified_date: String(prod?.product_last_modified_date || ""),
      product_created_by: String(prod?.product_created_by || ""),
      product_last_modified_by: String(prod?.product_last_modified_by || ""),
      category_id: prod ? Number(prod.category_id ?? 0) : 0,
      category_enabled: prod ? Boolean(prod.category_enabled) : false,
      category_discountable: prod ? Boolean(prod.category_discountable) : false,
      category_display_order: prod ? Number(prod.category_display_order ?? 0) : 0,
      category_kitchen_printer: String(prod?.category_kitchen_printer || ""),
      category_json: String(prod?.category_json || ""),
      pos_point_id: prod ? Number(prod.pos_point_id ?? 0) : 0,
      pos_point_enabled: prod ? Boolean(prod.pos_point_enabled) : false,
      pos_point_type: prod ? Number(prod.pos_point_type ?? 0) : 0,
      pos_point_separate: prod ? Boolean(prod.pos_point_separate) : false,
      pos_point_json: String(prod?.pos_point_json || ""),
      product_item_type: String(prod?.product_item_type || ""),
      product_service_type: String(prod?.product_service_type || ""),
      product_service_categories: String(prod?.product_service_categories || ""),
      account_group_1: String(prod?.account_group_1 || ""),
      account_group_2: String(prod?.account_group_2 || ""),
      account_group_3: String(prod?.account_group_3 || ""),
      product_tags: String(prod?.product_tags || ""),
      product_all_types: String(prod?.product_all_types || ""),
      pos_ticket_print_size: String(prod?.pos_ticket_print_size || ""),
      pos_use_payment_gateway: prod ? Boolean(prod.pos_use_payment_gateway) : false,
      pos_happy_hour_count: prod ? Number(prod.pos_happy_hour_count ?? 0) : 0,
      charge_category: String(
        c.charge_category || getChargeCategory(String(c.typeofcharge || ""))
      ),
      account_scope: String(
        c.account_scope ||
          (isCityLedgerRecord(
            Number(c.party_id) || 0,
            String(c.whopays || ""),
            "",
            "",
            ""
          )
            ? "City Ledger / Party"
            : "Guest Folio")
      ),
      is_credit_card: false,
      is_deposit_tx: false,
      is_discount: Boolean(c.is_discount) || /discount/i.test(String(res?.usernote || "")),
      state_label: res ? String(res.state_label || getResStateLabel(Number(res.state ?? 0))) : "—",
    };
    for (const [k, v] of Object.entries(c)) {
      if (!knownChargeKeys.has(k) && !(k in row)) {
        row[k] = v;
      }
    }
    combined.push(row);
  }

  combined.sort((a, b) =>
    String(b.activity_timestamp || b.activity_date).localeCompare(
      String(a.activity_timestamp || a.activity_date)
    )
  );
  return combined;
}

export function buildCombinedReservationRows(input: {
  reservations: NormalizedRow[];
  charges: NormalizedRow[];
  payments: NormalizedRow[];
  shifts: NormalizedRow[];
}): NormalizedRow[] {
  const shiftById = new Map<number, NormalizedRow>();
  for (const s of input.shifts) {
    const id = Number(s.id);
    if (id > 0) shiftById.set(id, s);
  }

  const chargesByRes = new Map<
    number,
    { room: number; tax: number; other: number; total: number; count: number }
  >();
  for (const c of input.charges) {
    const resId = Number(c.reservation_id) || 0;
    if (resId <= 0) continue;
    const amt = Number(c.amount ?? 0);
    const kind = String(c.typeofcharge ?? "").toLowerCase();
    const agg = chargesByRes.get(resId) ?? {
      room: 0,
      tax: 0,
      other: 0,
      total: 0,
      count: 0,
    };
    if (kind.includes("tax")) agg.tax += amt;
    else if (kind.includes("room")) agg.room += amt;
    else agg.other += amt;
    agg.total += amt;
    agg.count += 1;
    chargesByRes.set(resId, agg);
  }

  const payByRes = new Map<
    number,
    {
      collect: number;
      deposit: number;
      withdraw: number;
      net: number;
      count: number;
      methods: Set<string>;
      shifts: Set<string>;
    }
  >();
  for (const p of input.payments) {
    const resId = Number(p.reservation_id) || 0;
    if (resId <= 0) continue;
    const agg = payByRes.get(resId) ?? {
      collect: 0,
      deposit: 0,
      withdraw: 0,
      net: 0,
      count: 0,
      methods: new Set<string>(),
      shifts: new Set<string>(),
    };
    agg.collect += Number(p.collect ?? 0);
    agg.deposit += Number(p.deposit ?? 0);
    agg.withdraw += Number(p.withdraw ?? 0);
    agg.net += Number(p.net_amount ?? 0);
    agg.count += 1;
    const m = String(p.paytype ?? "").trim();
    if (m && m !== "Unspecified") agg.methods.add(m);
    const sh = shiftById.get(Number(p.shift_id) || 0);
    if (sh?.shiftname) agg.shifts.add(String(sh.shiftname));
    payByRes.set(resId, agg);
  }

  return input.reservations.map((r) => {
    const id = Number(r.id) || 0;
    const chg = chargesByRes.get(id);
    const pay = payByRes.get(id);
    const balance = Number(r.balance ?? 0);
    const netPaid = Number((pay?.net ?? 0).toFixed(2));
    const totalDeposits = Number((pay?.deposit ?? 0).toFixed(2));
    const stateCode = Number(r.state ?? 0);
    return {
      ...r,
      room_charges: Number((chg?.room ?? 0).toFixed(2)),
      tax_charges: Number((chg?.tax ?? 0).toFixed(2)),
      other_charges: Number((chg?.other ?? 0).toFixed(2)),
      total_charges: Number((chg?.total ?? 0).toFixed(2)),
      charge_count: chg?.count ?? 0,
      total_collected: Number((pay?.collect ?? 0).toFixed(2)),
      total_deposits: totalDeposits,
      total_withdrawals: Number((pay?.withdraw ?? 0).toFixed(2)),
      net_paid: netPaid,
      payment_count: pay?.count ?? 0,
      balance_status: getBalanceStatus(balance),
      has_balance: balance > 0.005,
      has_deposit: netPaid > 0 || totalDeposits > 0 || Number(r.payments ?? 0) > 0,
      state_label: String(r.state_label || getResStateLabel(stateCode)),
      payment_methods: pay && pay.methods.size > 0 ? Array.from(pay.methods).join(", ") : "—",
      shift_names: pay && pay.shifts.size > 0 ? Array.from(pay.shifts).join(", ") : "—",
    };
  });
}

export function buildCombinedDailyRows(input: {
  reservations: NormalizedRow[];
  charges: NormalizedRow[];
  payments: NormalizedRow[];
  startDate?: string;
  endDate?: string;
  timeZone?: string;
}): NormalizedRow[] {
  const dateSet = new Set<string>();

  if (input.startDate && input.endDate && input.startDate <= input.endDate) {
    const span = Math.min(180, Math.max(0, diffDaysYmd(input.startDate, input.endDate) ?? 0));
    for (let i = 0; i <= span; i++) {
      dateSet.add(addDaysYmd(input.startDate, i));
    }
  } else {
    for (const c of input.charges) {
      const d = extractYmd(c.chargedate);
      if (d) dateSet.add(d);
    }
    for (const p of input.payments) {
      const d = extractYmd(p.date_day);
      if (d) dateSet.add(d);
    }
    for (const r of input.reservations) {
      const cin = extractYmd(r.cindate);
      const cout = extractYmd(r.coutdate);
      if (cin) dateSet.add(cin);
      if (cout) dateSet.add(cout);
    }
    if (dateSet.size === 0) {
      dateSet.add(getTodayYmd(input.timeZone));
    }
  }

  let dates = Array.from(dateSet).sort((a, b) => b.localeCompare(a));
  if (input.startDate) dates = dates.filter((d) => d >= input.startDate!);
  if (input.endDate) dates = dates.filter((d) => d <= input.endDate!);

  const chargesByDay = new Map<
    string,
    { room: number; pos: number; tax: number; addons: number; total: number }
  >();
  for (const c of input.charges) {
    const day = extractYmd(c.chargedate);
    if (!day) continue;
    const agg = chargesByDay.get(day) ?? {
      room: 0,
      pos: 0,
      tax: 0,
      addons: 0,
      total: 0,
    };
    const amt = Number(c.amount ?? 0);
    const cat = String(c.charge_category || getChargeCategory(String(c.typeofcharge || "")));
    if (cat === "Room Revenue") agg.room += amt;
    else if (cat === "Tax & Service") agg.tax += amt;
    else if (cat === "POS / Folio Sales") agg.pos += amt;
    else agg.addons += amt;
    agg.total += amt;
    chargesByDay.set(day, agg);
  }

  const payByDay = new Map<
    string,
    { cash: number; card: number; other: number; collect: number; deposit: number; withdraw: number; net: number }
  >();
  for (const p of input.payments) {
    const day = extractYmd(p.date_day);
    if (!day) continue;
    const agg = payByDay.get(day) ?? {
      cash: 0,
      card: 0,
      other: 0,
      collect: 0,
      deposit: 0,
      withdraw: 0,
      net: 0,
    };
    const collect = Number(p.collect ?? 0);
    const deposit = Number(p.deposit ?? 0);
    const withdraw = Number(p.withdraw ?? 0);
    const net = Number(p.net_amount ?? 0);
    const method = String(p.paytype || "").toLowerCase();
    if (p.is_credit_card) agg.card += collect;
    else if (method.includes("cash")) agg.cash += collect;
    else agg.other += collect;
    agg.collect += collect;
    agg.deposit += deposit;
    agg.withdraw += withdraw;
    agg.net += net;
    payByDay.set(day, agg);
  }

  return dates.map((day) => {
    let arrivals = 0;
    let departures = 0;
    let stayovers = 0;
    let occupiedRooms = 0;
    let adults = 0;
    let children = 0;
    let blockedRooms = 0;
    let cancellationsNoshows = 0;
    let newReservations = 0;
    let expectedRoomRev = 0;

    for (const r of input.reservations) {
      const cin = extractYmd(r.cindate);
      const cout = extractYmd(r.coutdate);
      const created = extractYmd(r.created_day);
      const st = Number(r.state ?? 0);

      if (created === day) newReservations += 1;

      if (st === 3) {
        if (cin && cout && cin <= day && cout > day) blockedRooms += 1;
        continue;
      }
      if (st === 4 || st === 5) {
        if (cin === day) cancellationsNoshows += 1;
        continue;
      }

      if (!cin || !cout) continue;
      if (cin === day) arrivals += 1;
      if (cout === day) departures += 1;
      const inStay =
        (cin <= day && cout > day) || (cin === day && cout === day);
      if (inStay) {
        occupiedRooms += 1;
        if (cin < day && cout > day) stayovers += 1;
        adults += Number(r.nadult ?? 0);
        children += Number(r.nchild ?? 0);
        expectedRoomRev += Number(r.avg_rate ?? 0);
      }
    }

    const chg = chargesByDay.get(day);
    const pay = payByDay.get(day);
    const roomRev = Number((chg?.room ?? 0).toFixed(2));
    const expRoomRev = Number(expectedRoomRev.toFixed(2));
    const totalCharges = Number((chg?.total ?? 0).toFixed(2));
    const netCash = Number((pay?.net ?? 0).toFixed(2));
    const adrBase = roomRev > 0 ? roomRev : expRoomRev;

    return {
      date: day,
      occupied_rooms: occupiedRooms,
      arrivals,
      departures,
      stayovers,
      adults,
      children,
      total_guests: adults + children,
      blocked_rooms: blockedRooms,
      cancellations_noshows: cancellationsNoshows,
      new_reservations: newReservations,
      room_revenue: roomRev,
      expected_room_revenue: expRoomRev,
      adr_estimate:
        occupiedRooms > 0 ? Number((adrBase / occupiedRooms).toFixed(2)) : 0,
      pos_service_revenue: Number((chg?.pos ?? 0).toFixed(2)),
      tax_revenue: Number((chg?.tax ?? 0).toFixed(2)),
      addons_adjustments: Number((chg?.addons ?? 0).toFixed(2)),
      total_charges: totalCharges,
      cash_collected: Number((pay?.cash ?? 0).toFixed(2)),
      card_collected: Number((pay?.card ?? 0).toFixed(2)),
      other_collected: Number((pay?.other ?? 0).toFixed(2)),
      total_collected: Number((pay?.collect ?? 0).toFixed(2)),
      deposits_collected: Number((pay?.deposit ?? 0).toFixed(2)),
      withdrawals: Number((pay?.withdraw ?? 0).toFixed(2)),
      net_cash_flow: netCash,
      charges_vs_cash_variance: Number((totalCharges - netCash).toFixed(2)),
    };
  });
}

export function buildCombinedShiftRows(input: {
  shifts: NormalizedRow[];
  payments: NormalizedRow[];
}): NormalizedRow[] {
  const payByShift = new Map<
    number,
    {
      count: number;
      collect: number;
      deposit: number;
      withdraw: number;
      net: number;
      methods: Set<string>;
      resIds: Set<number>;
    }
  >();

  for (const p of input.payments) {
    const sid = Number(p.shift_id) || 0;
    if (sid <= 0) continue;
    const agg = payByShift.get(sid) ?? {
      count: 0,
      collect: 0,
      deposit: 0,
      withdraw: 0,
      net: 0,
      methods: new Set<string>(),
      resIds: new Set<number>(),
    };
    agg.count += 1;
    agg.collect += Number(p.collect ?? 0);
    agg.deposit += Number(p.deposit ?? 0);
    agg.withdraw += Number(p.withdraw ?? 0);
    agg.net += Number(p.net_amount ?? 0);
    const m = String(p.paytype ?? "").trim();
    if (m) agg.methods.add(m);
    const rid = Number(p.reservation_id) || 0;
    if (rid > 0) agg.resIds.add(rid);
    payByShift.set(sid, agg);
  }

  return input.shifts.map((s) => {
    const sid = Number(s.id) || 0;
    const agg = payByShift.get(sid);
    return {
      ...s,
      tx_count: agg?.count ?? 0,
      total_collect: Number((agg?.collect ?? 0).toFixed(2)),
      total_deposit: Number((agg?.deposit ?? 0).toFixed(2)),
      total_withdraw: Number((agg?.withdraw ?? 0).toFixed(2)),
      net_cashflow: Number((agg?.net ?? 0).toFixed(2)),
      payment_methods:
        agg && agg.methods.size > 0 ? Array.from(agg.methods).join(", ") : "—",
      reservations_touched: agg?.resIds.size ?? 0,
    };
  });
}

function extractHms(timestamp: string): string {
  const m = timestamp.match(/T(\d{2}:\d{2}:\d{2})/) || timestamp.match(/\s(\d{2}:\d{2}:\d{2})/);
  return m ? m[1] : "";
}

export function buildPosCheckRows(input: {
  charges: NormalizedRow[];
  payments: NormalizedRow[];
  products: NormalizedRow[];
  reservations: NormalizedRow[];
  shifts?: NormalizedRow[];
  startDate?: string;
  endDate?: string;
  timeZone?: string;
}): NormalizedRow[] {
  const hotelTimeZone = input.timeZone || "Asia/Phnom_Penh";
  // 1. Deduplicate charges & payments (prevents InnGenius page-boundary duplicates)
  const seenCharges = new Set<string>();
  const uniqueCharges: NormalizedRow[] = [];
  for (const c of input.charges) {
    const key = `${c.id}|${c.typeofcharge}|${c.tax_id ?? ""}|${c.folioitem_id}|${c.amount}|${c.tax}|${c.product}`;
    if (seenCharges.has(key)) continue;
    seenCharges.add(key);
    uniqueCharges.push(c);
  }

  const seenPayments = new Set<string>();
  const uniquePayments: NormalizedRow[] = [];
  for (const p of input.payments) {
    const key = `${p.id}`;
    if (seenPayments.has(key)) continue;
    seenPayments.add(key);
    uniquePayments.push(p);
  }

  // 2. Build lookup indexes
  const resById = new Map<number, NormalizedRow>();
  for (const r of input.reservations) {
    const id = Number(r.id);
    if (id > 0) resById.set(id, r);
  }

  const shiftById = new Map<number, NormalizedRow>();
  for (const s of input.shifts ?? []) {
    const id = Number(s.id);
    if (id > 0) shiftById.set(id, s);
  }

  // Helper to copy every variable from a raw DB row using consistent key resolution
  const copyDbFields = (
    target: NormalizedRow,
    src: NormalizedRow | undefined,
    prefix: string,
    taken: Set<string>
  ) => {
    if (!src) return;
    for (const [k, v] of Object.entries(src)) {
      const destKey = !taken.has(k) ? k : `${prefix}${k}`;
      if (!(destKey in target)) {
        target[destKey] = v;
      }
    }
  };

  const posBaseKeys = new Set(DATASET_DEFINITIONS.pos_checks.fields.map((f) => f.key));
  const rawKeyMapForCopy = () => {
    const used = new Set<string>(posBaseKeys);
    const plan: {
      dataset: RawDatasetKey;
      prefix: string;
      mapping: [string, string][];
    }[] = [];
    for (const spec of FIVE_DB_MERGE_SPECS) {
      const mapping: [string, string][] = [];
      for (const rf of DATASET_DEFINITIONS[spec.dataset].fields) {
        const dest = resolveMergedFieldKey(rf.key, spec.prefix, used);
        used.add(dest);
        mapping.push([rf.key, dest]);
      }
      plan.push({ dataset: spec.dataset, prefix: spec.prefix, mapping });
    }
    return plan;
  };
  const dbFieldPlan = rawKeyMapForCopy();
  const planByDb = new Map(dbFieldPlan.map((p) => [p.dataset, p]));

  const enrichWithFiveDbs = (
    baseRow: NormalizedRow,
    sources: Partial<Record<RawDatasetKey, NormalizedRow | undefined>>
  ): NormalizedRow => {
    const out: NormalizedRow = { ...baseRow };
    for (const spec of FIVE_DB_MERGE_SPECS) {
      const src = sources[spec.dataset];
      const plan = planByDb.get(spec.dataset);
      const mappedSrcKeys = new Set<string>();
      if (plan) {
        for (const [srcKey, destKey] of plan.mapping) {
          mappedSrcKeys.add(srcKey);
          if (!(destKey in out)) {
            out[destKey] = src && srcKey in src ? src[srcKey] : null;
          }
        }
      }
      // Attach only truly extra/undiscovered raw API fields (avoid duplicating mapped fields)
      if (src) {
        const extraOnly: NormalizedRow = {};
        for (const [k, v] of Object.entries(src)) {
          if (!mappedSrcKeys.has(k)) extraOnly[k] = v;
        }
        copyDbFields(out, extraOnly, spec.prefix, new Set(Object.keys(out)));
      }
    }
    return out;
  };

  const prodsByName = new Map<string, NormalizedRow[]>();
  for (const pr of input.products) {
    const name = String(pr.product_name ?? "").trim().toLowerCase();
    if (!name) continue;
    const list = prodsByName.get(name) ?? [];
    list.push(pr);
    prodsByName.set(name, list);
  }

  const pickBestProduct = (
    nameKey: string,
    baseUnit: number,
    inclUnit: number
  ): NormalizedRow | undefined => {
    const candidates = prodsByName.get(nameKey);
    if (!candidates || candidates.length === 0) return undefined;
    if (candidates.length === 1) return candidates[0];
    let best = candidates[0];
    let bestDiff = Number.POSITIVE_INFINITY;
    for (const c of candidates) {
      const px = Number(c.price_excluding_tax ?? 0);
      const pi = Number(c.price_including_percentage_tax ?? 0);
      const diff = Math.min(
        Math.abs(px - baseUnit),
        Math.abs(pi - inclUnit),
        Math.abs(px - inclUnit),
        Math.abs(pi - baseUnit)
      );
      if (diff < bestDiff) {
        bestDiff = diff;
        best = c;
      }
    }
    return best;
  };

  // 3. Group POS-only charges (folio_id > 0) by folio_id
  const chargesByFolio = new Map<number, NormalizedRow[]>();
  for (const c of uniqueCharges) {
    const fid = Number(c.folio_id) || 0;
    if (fid <= 0) continue;
    const list = chargesByFolio.get(fid) ?? [];
    list.push(c);
    chargesByFolio.set(fid, list);
  }

  const paymentsByFolio = new Map<number, NormalizedRow[]>();
  for (const p of uniquePayments) {
    const fid = Number(p.folio_id) || 0;
    if (fid <= 0) continue;
    const list = paymentsByFolio.get(fid) ?? [];
    list.push(p);
    paymentsByFolio.set(fid, list);
  }

  interface FolioBuild {
    folioId: number;
    checkDate: string;
    checkTime: string;
    employee: string;
    reservationId: number;
    roomNo: string;
    guestName: string;
    guestCount: number;
    billType: string;
    settlementMethod: string;
    checkTotal: number;
    resRow?: NormalizedRow;
    payRow?: NormalizedRow;
    shiftRow?: NormalizedRow;
    itemLines: {
      folioItemId: number;
      itemCode: string;
      description: string;
      productId: number;
      productCode: string;
      productName: string;
      posPointName: string;
      categoryName: string;
      qty: number;
      unitPrice: number;
      discounts: number;
      baseAmount: number;
      taxAmount: number;
      extendedAmt: number;
      time: string;
      chargeRow?: NormalizedRow;
      productRow?: NormalizedRow;
    }[];
    settlementLines: {
      itemCode: string;
      description: string;
      extendedAmt: number;
      time: string;
      payRow?: NormalizedRow;
    }[];
  }

  const folios: FolioBuild[] = [];

  for (const [folioId, fCharges] of chargesByFolio.entries()) {
    const fPayments = paymentsByFolio.get(folioId) ?? [];

    // Resolve check date (prefer chargedate, fallback to payment date_day)
    const chargeDate =
      fCharges
        .map((c) => extractYmd(c.chargedate))
        .find((d): d is string => Boolean(d)) ??
      fPayments
        .map((p) => extractYmd(p.date_day))
        .find((d): d is string => Boolean(d)) ??
      "";

    if (input.startDate && (!chargeDate || chargeDate < input.startDate)) continue;
    if (input.endDate && (!chargeDate || chargeDate > input.endDate)) continue;

    // Group charges by folioitem_id (combines base item row + percentage tax rows into 1 line item)
    const itemBuckets = new Map<
      number,
      {
        folioItemId: number;
        product: string;
        baseAmount: number;
        taxAmount: number;
        qty: number;
        dateCreated: string;
        staff: string;
        chargeRow: NormalizedRow;
      }
    >();

    let reservationId = 0;
    let fallbackStaff = "";

    for (const c of fCharges) {
      const rId = Number(c.reservation_id) || 0;
      if (rId > 0 && reservationId === 0) reservationId = rId;
      const st = String(c.staff_user ?? "").trim();
      if (st && st !== "—" && !fallbackStaff) fallbackStaff = st;

      const fiId = Number(c.folioitem_id) || Number(c.id) || 0;
      const isTax = String(c.typeofcharge ?? "").toLowerCase().includes("tax");
      const amt = Number(c.amount ?? 0);
      const q = Number(c.qty ?? 0);

      const bucket = itemBuckets.get(fiId) ?? {
        folioItemId: fiId,
        product: String(c.product ?? "").trim() || "POS Item",
        baseAmount: 0,
        taxAmount: 0,
        qty: 0,
        dateCreated: String(c.datecreated ?? ""),
        staff: st,
        chargeRow: c,
      };

      if (isTax) {
        bucket.taxAmount += amt;
      } else {
        bucket.baseAmount += amt;
        bucket.chargeRow = c;
        if (q !== 0) bucket.qty += q;
        const prodName = String(c.product ?? "").trim();
        if (prodName) bucket.product = prodName;
      }
      if (!bucket.dateCreated && c.datecreated) {
        bucket.dateCreated = String(c.datecreated);
      }
      itemBuckets.set(fiId, bucket);
    }

    const payTime =
      fPayments.map((p) => extractHms(String(p.date ?? ""))).find(Boolean) ?? "";
    const chargeTime =
      Array.from(itemBuckets.values())
        .map((b) => utcIsoToLocalHms(b.dateCreated, hotelTimeZone))
        .find(Boolean) ?? "";
    const checkTime = payTime || chargeTime || "00:00:00";

    const payStaff =
      fPayments
        .map((p) => String(p.staff_user ?? "").trim())
        .find((s) => Boolean(s) && s !== "—") ?? "";
    const employee = payStaff || fallbackStaff || "—";

    const res = reservationId > 0 ? resById.get(reservationId) : undefined;
    const rawRoom = String(res?.roomno ?? "").trim();
    const roomNo = rawRoom && rawRoom !== "-" ? rawRoom : "";
    const guestName = String(res?.guest_name ?? "").trim();
    const guestCount = res ? Number(res.total_guests ?? 0) : 0;

    // Sort items chronologically within the bill
    const sortedItems = Array.from(itemBuckets.values()).sort(
      (a, b) => a.folioItemId - b.folioItemId
    );

    const itemLines: FolioBuild["itemLines"] = [];
    let checkTotalRaw = 0;

    for (const b of sortedItems) {
      const qty = b.qty !== 0 ? Number(b.qty.toFixed(2)) : b.baseAmount !== 0 ? 1 : 0;
      const baseAmount = Number(b.baseAmount.toFixed(2));
      const taxAmount = Number(b.taxAmount.toFixed(2));
      const rawTotal = b.baseAmount + b.taxAmount;
      const extendedAmt = Number(rawTotal.toFixed(2));
      const discounts = rawTotal < 0 ? Number(Math.abs(rawTotal).toFixed(2)) : 0;
      const absQty = Math.abs(qty) > 0 ? Math.abs(qty) : 1;
      const unitPrice = Number((extendedAmt / absQty).toFixed(2));
      checkTotalRaw += rawTotal;

      const matchedProd = pickBestProduct(
        b.product.toLowerCase(),
        Math.abs(b.baseAmount) / absQty,
        Math.abs(rawTotal) / absQty
      );
      const productId = Number(matchedProd?.product_id ?? 0);
      const productCode = String(matchedProd?.product_code ?? "").trim();
      const posPointName = String(matchedProd?.pos_point_name ?? "").trim() || "POS";
      const categoryName = String(matchedProd?.category_name ?? "").trim() || "Uncategorized";

      itemLines.push({
        folioItemId: b.folioItemId,
        itemCode: productCode || `#${b.folioItemId}`,
        description: b.product,
        productId,
        productCode,
        productName: b.product,
        posPointName,
        categoryName,
        qty,
        unitPrice,
        discounts,
        baseAmount,
        taxAmount,
        extendedAmt,
        time:
          payTime ||
          utcIsoToLocalHms(b.dateCreated, hotelTimeZone) ||
          checkTime,
        chargeRow: b.chargeRow,
        productRow: matchedProd,
      });
    }

    const checkTotal = Number(checkTotalRaw.toFixed(2));

    // Build settlement / tender lines matching legacy POS check layout
    const settlementLines: FolioBuild["settlementLines"] = [];
    let billType = reservationId > 0 && fPayments.length === 0 ? "Bill to Room" : "POS Walk-In";
    let settlementMethod = "Open / Unpaid";

    if (fPayments.length > 0) {
      const methods: string[] = [];
      for (const p of fPayments) {
        const payAmt = Number(
          (
            Number(p.collect ?? 0) +
            Number(p.deposit ?? 0) -
            Number(p.withdraw ?? 0)
          ).toFixed(2)
        );
        const method = String(p.paytype ?? "").trim() || "POS Payment";
        methods.push(method);
        const isFoc = /foc|comp|free/i.test(method);
        const isDb = /direct\s*bill|city\s*ledger/i.test(method);
        const code = isFoc ? "!FOC" : isDb ? "!DB" : "!PAY";
        const desc = isFoc ? `${method} (Complementary)` : method;
        settlementLines.push({
          itemCode: code,
          description: desc,
          extendedAmt: Number((-payAmt).toFixed(2)),
          time: extractHms(String(p.date ?? "")) || checkTime,
          payRow: p,
        });
      }
      settlementMethod = Array.from(new Set(methods)).join(", ");
      if (reservationId > 0) billType = "POS + Room";
    } else if (reservationId > 0) {
      const roomLabel = roomNo ? `Bill to Room - ${roomNo}` : `Bill to Room - Res #${reservationId}`;
      settlementLines.push({
        itemCode: "!DB",
        description: roomLabel,
        extendedAmt: Number((-checkTotal).toFixed(2)),
        time: checkTime,
      });
      settlementMethod = "Bill to Room";
    }

    const primaryPayRow = fPayments[0];
    const primaryShiftId = Number(primaryPayRow?.shift_id ?? 0);
    const primaryShiftRow = primaryShiftId > 0 ? shiftById.get(primaryShiftId) : undefined;

    folios.push({
      folioId,
      checkDate: chargeDate,
      checkTime,
      employee,
      reservationId,
      roomNo,
      guestName,
      guestCount,
      billType,
      settlementMethod,
      checkTotal,
      resRow: res,
      payRow: primaryPayRow,
      shiftRow: primaryShiftRow,
      itemLines,
      settlementLines,
    });
  }

  // 4. Sort chronologically and number Check: 1, 2, 3...
  folios.sort((a, b) => {
    const dCmp = a.checkDate.localeCompare(b.checkDate);
    if (dCmp !== 0) return dCmp;
    const tCmp = a.checkTime.localeCompare(b.checkTime);
    if (tCmp !== 0) return tCmp;
    return a.folioId - b.folioId;
  });

  const dayCounter = new Map<string, number>();
  const rows: NormalizedRow[] = [];

  folios.forEach((f, idx) => {
    const checkNo = idx + 1;
    const dailyNo = (dayCounter.get(f.checkDate) ?? 0) + 1;
    dayCounter.set(f.checkDate, dailyNo);

    const primaryOutlet = f.itemLines[0]?.posPointName || "POS";
    const primaryCategory = f.itemLines[0]?.categoryName || "Uncategorized";

    for (const item of f.itemLines) {
      rows.push(
        enrichWithFiveDbs(
          {
            check_no: checkNo,
            daily_check_no: dailyNo,
            folio_id: f.folioId,
            line_type: "Item",
            item_code: item.itemCode,
            description: item.description,
            check_date: f.checkDate,
            check_time: item.time,
            qty: item.qty,
            unit_price: item.unitPrice,
            discounts: item.discounts,
            extended_amt: item.extendedAmt,
            base_amount: item.baseAmount,
            tax_amount: item.taxAmount,
            item_sales_amount: item.extendedAmt,
            check_total: f.checkTotal,
            employee: f.employee,
            guest_count: f.guestCount,
            room_no: f.roomNo || "—",
            guest_name: f.guestName || "—",
            bill_type: f.billType,
            settlement_method: f.settlementMethod,
            pos_point_name: item.posPointName,
            category_name: item.categoryName,
            product_id: item.productId,
            product_code: item.productCode,
            product_name: item.productName,
            reservation_id: f.reservationId,
          },
          {
            paymentsdb: f.payRow,
            reservationdetaileddb: f.resRow,
            chargesdb: item.chargeRow,
            FullProductList: item.productRow,
            shift_activations: f.shiftRow,
          }
        )
      );
    }

    for (const s of f.settlementLines) {
      const sPay = s.payRow ?? f.payRow;
      const sShiftId = Number(sPay?.shift_id ?? 0);
      const sShift = sShiftId > 0 ? shiftById.get(sShiftId) : f.shiftRow;
      rows.push(
        enrichWithFiveDbs(
          {
            check_no: checkNo,
            daily_check_no: dailyNo,
            folio_id: f.folioId,
            line_type: "Settlement",
            item_code: s.itemCode,
            description: s.description,
            check_date: f.checkDate,
            check_time: s.time,
            qty: 0,
            unit_price: 0,
            discounts: 0,
            extended_amt: s.extendedAmt,
            base_amount: 0,
            tax_amount: 0,
            item_sales_amount: 0,
            check_total: f.checkTotal,
            employee: f.employee,
            guest_count: f.guestCount,
            room_no: f.roomNo || "—",
            guest_name: f.guestName || "—",
            bill_type: f.billType,
            settlement_method: f.settlementMethod,
            pos_point_name: primaryOutlet,
            category_name: primaryCategory,
            product_id: 0,
            product_code: "",
            product_name: "",
            reservation_id: f.reservationId,
          },
          {
            paymentsdb: sPay,
            reservationdetaileddb: f.resRow,
            shift_activations: sShift,
          }
        )
      );
    }
  });

  return rows;
}

export function buildNightAuditRows(input: {
  reservations: NormalizedRow[];
  charges: NormalizedRow[];
  payments: NormalizedRow[];
  products: NormalizedRow[];
  shifts: NormalizedRow[];
  hiddenRoomTypes?: string[];
  startDate?: string;
  endDate?: string;
  timeZone?: string;
}): NormalizedRow[] {
  const today = getTodayYmd(input.timeZone || "Asia/Phnom_Penh");
  const startYmd = extractYmd(input.startDate) || extractYmd(input.endDate) || today;
  const endYmd = extractYmd(input.endDate) || startYmd;
  const periodStart = startYmd <= endYmd ? startYmd : endYmd;
  const periodEnd = startYmd <= endYmd ? endYmd : startYmd;
  const periodNights = Math.max(1, (diffDaysYmd(periodStart, periodEnd) ?? 0) + 1);
  const nextDay = addDaysYmd(periodEnd, 1);

  // Deduplicate reservations, charges, payments
  const seenRes = new Set<number>();
  const uniqueRes: NormalizedRow[] = [];
  for (const r of input.reservations) {
    const id = Number(r.id) || 0;
    if (id > 0) {
      if (seenRes.has(id)) continue;
      seenRes.add(id);
    }
    uniqueRes.push(r);
  }

  const seenChg = new Set<string>();
  const uniqueCharges: NormalizedRow[] = [];
  for (const c of input.charges) {
    const k = `${c.id}|${c.typeofcharge}|${c.tax_id ?? ""}|${c.folioitem_id}|${c.amount}|${c.tax}|${c.product}`;
    if (seenChg.has(k)) continue;
    seenChg.add(k);
    uniqueCharges.push(c);
  }

  const seenPay = new Set<number>();
  const uniquePayments: NormalizedRow[] = [];
  for (const p of input.payments) {
    const id = Number(p.id) || 0;
    if (id > 0) {
      if (seenPay.has(id)) continue;
      seenPay.add(id);
    }
    uniquePayments.push(p);
  }

  // Product lookup for category enrichment on Item Sales
  const prodByName = new Map<string, NormalizedRow>();
  for (const pr of input.products) {
    const nm = String(pr.product_name ?? "").trim().toLowerCase();
    if (nm && !prodByName.has(nm)) prodByName.set(nm, pr);
  }

  // Detect distinct physical rooms across reservations (excluding hidden room types like Desk Folio / Connecting)
  const roomSet = new Set<string>();
  for (const r of uniqueRes) {
    const rt = String(r.roomtype ?? "").trim();
    const rm = String(r.roomno ?? "").trim();
    if (isHiddenRoomType(rt, rm, input.hiddenRoomTypes)) continue;
    if (/^\d+\s*-\s*\d+$/.test(rm)) continue;
    if (rm && rm !== "-" && rm !== "—") {
      roomSet.add(rm);
    }
  }

  // Helper: reservation overlaps [periodStart, periodEnd]
  const overlapsPeriod = (cin: string, cout: string): boolean => {
    if (!cin || !cout) return false;
    if (cin === cout) return cin >= periodStart && cin <= periodEnd;
    return cin <= periodEnd && cout > periodStart;
  };

  // Partition guest lists
  const inHouseList: NormalizedRow[] = [];
  const nextArrivalsList: NormalizedRow[] = [];
  const nextDeparturesList: NormalizedRow[] = [];
  const cancelNoShowList: NormalizedRow[] = [];
  const newResList: NormalizedRow[] = [];
  const rentedRoomsSet = new Set<string>();
  const blockedRoomsSet = new Set<string>();

  let arrivalsCount = 0;
  let departuresCount = 0;
  let blockedCount = 0;
  let rentedRoomNights = 0;
  let estRoomRevInHouse = 0;

  for (const r of uniqueRes) {
    const rt = String(r.roomtype ?? "").trim();
    const rm = String(r.roomno ?? "").trim();
    if (isHiddenRoomType(rt, rm, input.hiddenRoomTypes)) continue;

    const cin = extractYmd(r.cindate) || "";
    const cout = extractYmd(r.coutdate) || "";
    const created = extractYmd(r.created_day) || "";
    const st = Number(r.state ?? 0);

    if (st === 3) {
      if (overlapsPeriod(cin, cout)) {
        blockedCount += 1;
        if (rm && rm !== "-" && rm !== "—") blockedRoomsSet.add(rm);
      }
      continue;
    }

    if (st === 4 || st === 5) {
      const inRange =
        (cin >= periodStart && cin <= periodEnd) ||
        (created >= periodStart && created <= periodEnd && !cin);
      if (inRange) cancelNoShowList.push(r);
      continue;
    }

    // Active reservation (state 0, 1, 2)
    if (overlapsPeriod(cin, cout)) {
      inHouseList.push(r);
      if (rm && rm !== "-" && rm !== "—") rentedRoomsSet.add(rm);
      // Compute overlapping nights in period
      const effStart = cin > periodStart ? cin : periodStart;
      const effEnd = cout < addDaysYmd(periodEnd, 1) ? cout : addDaysYmd(periodEnd, 1);
      const ov = cin === cout ? 1 : Math.max(1, diffDaysYmd(effStart, effEnd) ?? 1);
      rentedRoomNights += ov;
      estRoomRevInHouse += Number(r.avg_rate ?? 0) * ov;
    }

    if (cin >= periodStart && cin <= periodEnd) arrivalsCount += 1;
    if (cout >= periodStart && cout <= periodEnd) departuresCount += 1;

    if (cin === nextDay) nextArrivalsList.push(r);
    if (cout === nextDay) nextDeparturesList.push(r);
    if (created >= periodStart && created <= periodEnd) newResList.push(r);
  }

  // Charges within period
  let roomChargesPosted = 0;
  let posChargesPosted = 0;
  let addonChargesPosted = 0;
  let otherChargesPosted = 0;
  let taxChargesPosted = 0;

  const itemSalesMap = new Map<
    string,
    {
      product: string;
      category: string;
      qty: number;
      amount: number;
      g1: string;
      g2: string;
      g3: string;
      allTypes: string;
    }
  >();
  const extraChargesMap = new Map<
    string,
    { product: string; category: string; qty: number; amount: number }
  >();

  for (const c of uniqueCharges) {
    const cd = extractYmd(c.chargedate) || "";
    if (!cd || cd < periodStart || cd > periodEnd) continue;
    const amt = Number(c.amount ?? 0);
    const tcRaw = String(c.typeofcharge ?? "").trim();
    const tc = tcRaw.toLowerCase();

    if (tc.includes("tax")) {
      taxChargesPosted += amt;
    } else if (tc === "roomrates" || tc.includes("roomrate")) {
      roomChargesPosted += amt;
    } else if (tc === "folios" || tc.includes("folio")) {
      posChargesPosted += amt;
      const prod = String(c.product ?? "").trim() || "POS Item";
      const matched = prodByName.get(prod.toLowerCase());
      const cat = String(matched?.category_name ?? "").trim() || "POS / F&B";
      const qty = Number(c.qty ?? 0) || (amt !== 0 ? 1 : 0);
      const cur = itemSalesMap.get(prod) ?? {
        product: prod,
        category: cat,
        qty: 0,
        amount: 0,
        g1: String(matched?.account_group_1 ?? ""),
        g2: String(matched?.account_group_2 ?? ""),
        g3: String(matched?.account_group_3 ?? ""),
        allTypes: String(matched?.product_all_types ?? ""),
      };
      cur.qty += qty;
      cur.amount += amt;
      itemSalesMap.set(prod, cur);
    } else if (tc === "addons" || tc.includes("addon")) {
      addonChargesPosted += amt;
      const prod = String(c.product ?? "").trim() || "Add-on";
      const cat = "Add-on";
      const key = `${prod.toLowerCase()}|${cat.toLowerCase()}`;
      const qty = Number(c.qty ?? 0) || (amt !== 0 ? 1 : 0);
      const cur = extraChargesMap.get(key) ?? {
        product: prod,
        category: cat,
        qty: 0,
        amount: 0,
      };
      cur.qty += qty;
      cur.amount += amt;
      extraChargesMap.set(key, cur);
    } else {
      otherChargesPosted += amt;
      const prod = String(c.product ?? "").trim() || tcRaw || "Extra Charge";
      const cat = tcRaw
        ? tcRaw.charAt(0).toUpperCase() + tcRaw.slice(1)
        : "Other Charge";
      const key = `${prod.toLowerCase()}|${cat.toLowerCase()}`;
      const qty = Number(c.qty ?? 0) || (amt !== 0 ? 1 : 0);
      const cur = extraChargesMap.get(key) ?? {
        product: prod,
        category: cat,
        qty: 0,
        amount: 0,
      };
      cur.qty += qty;
      cur.amount += amt;
      extraChargesMap.set(key, cur);
    }
  }

  // Payments (Cashier Report & Deposits Taken) within period
  const cashierByMethod = new Map<string, number>();
  const depositsByMethod = new Map<string, number>();

  for (const p of uniquePayments) {
    const pd = extractYmd(p.date_day) || "";
    if (!pd || pd < periodStart || pd > periodEnd) continue;
    const method = String(p.paytype ?? "").trim() || "Unspecified";
    const collect = Number(p.collect ?? 0);
    const deposit = Number(p.deposit ?? 0);
    const withdraw = Number(p.withdraw ?? 0);

    cashierByMethod.set(
      method,
      Number(((cashierByMethod.get(method) ?? 0) + (collect - withdraw)).toFixed(2))
    );
    if (deposit !== 0) {
      depositsByMethod.set(
        method,
        Number(((depositsByMethod.get(method) ?? 0) + deposit).toFixed(2))
      );
    } else if (!(depositsByMethod.has(method))) {
      depositsByMethod.set(method, 0);
    }
  }

  // Include zero rows for all methods seen across both tables so they mirror cleanly
  const allMethods = new Set<string>([
    ...Array.from(cashierByMethod.keys()),
    ...Array.from(depositsByMethod.keys()),
  ]);
  for (const m of allMethods) {
    if (!cashierByMethod.has(m)) cashierByMethod.set(m, 0);
    if (!depositsByMethod.has(m)) depositsByMethod.set(m, 0);
  }

  // Compute KPI figures
  const totalRoomRevenue = Number(
    (roomChargesPosted > 0 ? roomChargesPosted : estRoomRevInHouse).toFixed(2)
  );
  const totalRevenue = Number(
    (
      roomChargesPosted +
      posChargesPosted +
      addonChargesPosted +
      otherChargesPosted +
      taxChargesPosted
    ).toFixed(2)
  );
  const displayRevenue = totalRevenue > 0 ? totalRevenue : totalRoomRevenue;

  const rentedRooms = rentedRoomsSet.size || inHouseList.length;
  const blockedRooms = blockedRoomsSet.size || blockedCount;
  const detectedCapacity = Math.max(roomSet.size, rentedRooms + blockedRooms);
  const availableRooms = Math.max(0, detectedCapacity - rentedRooms - blockedRooms);
  const roomNightsCap = detectedCapacity * periodNights;

  const adr =
    rentedRoomNights > 0
      ? Number((totalRoomRevenue / rentedRoomNights).toFixed(2))
      : 0;
  const revpar =
    roomNightsCap > 0
      ? Number((totalRoomRevenue / roomNightsCap).toFixed(2))
      : 0;

  const cancelNoShowRev = Number(
    cancelNoShowList
      .reduce((s, r) => s + Number(r.est_room_total ?? 0), 0)
      .toFixed(2)
  );
  const newResRev = Number(
    newResList.reduce((s, r) => s + Number(r.est_room_total ?? 0), 0).toFixed(2)
  );

  // Common KPI snapshot stamped on every emitted row so ReportTable, Customize & exports see them
  const metaStamp: NormalizedRow = {
    audit_date: periodEnd,
    period_start: periodStart,
    period_end: periodEnd,
    period_nights: periodNights,
    room_capacity: detectedCapacity,
    rented_rooms: rentedRooms,
    blocked_rooms: blockedRooms,
    available_rooms: availableRooms,
    room_nights_cap: roomNightsCap,
    in_house_count: inHouseList.length,
    arrivals_count: arrivalsCount,
    departures_count: departuresCount,
    total_revenue: displayRevenue,
    room_charges: Number(roomChargesPosted.toFixed(2)),
    adr,
    revpar,
    cancel_noshow_count: cancelNoShowList.length,
    cancel_noshow_rev: cancelNoShowRev,
    new_res_count: newResList.length,
    new_res_rev: newResRev,
  };

  // Pre-build 5-DB enrichment helper for Night Audit rows
  const baseTaken = new Set<string>([
    ...DATASET_DEFINITIONS.night_audit.fields.map((f) => f.key),
  ]);
  const enrichResRow = (section: string, r: NormalizedRow): NormalizedRow => {
    const first = String(r.firstname ?? "").trim();
    const last = String(r.lastname ?? "").trim();
    const fallbackParts = String(r.guest_name ?? "").trim().split(/\s+/);
    const out: NormalizedRow = {
      ...metaStamp,
      section,
      stat_label: "",
      firstname: first || fallbackParts[0] || "Guest",
      lastname: last || fallbackParts.slice(1).join(" ") || "",
      roomtype: String(r.roomtype ?? "—"),
      id_type: String(r.idtype ?? r.id_type ?? ""),
      id_no: String(r.idno ?? r.id_no ?? ""),
      roomno: String(r.roomno ?? "-"),
      total_amount: Number(Number(r.est_room_total ?? 0).toFixed(2)),
      rate: Number(Number(r.avg_rate ?? 0).toFixed(2)),
      occupancy: Number(r.total_guests ?? 0),
      cindate: String(r.cindate ?? ""),
      coutdate: String(r.coutdate ?? ""),
      source: String(r.source ?? "Direct"),
      payment_method: "",
      product: "",
      category_name: "",
      qty: 0,
      amount: Number(Number(r.est_room_total ?? 0).toFixed(2)),
      nights: Number(r.nights ?? 0),
      reservation_id: Number(r.id ?? 0),
      state_label: String(r.state_label ?? ""),
    };
    for (const [k, v] of Object.entries(r)) {
      const dest = !baseTaken.has(k) ? k : `res_${k}`;
      if (!(dest in out)) out[dest] = v;
    }
    return out;
  };

  const rows: NormalizedRow[] = [];

  // 1. Daily Statistics rows
  const dailyStats = [
    { label: "RENT", amount: Number(roomChargesPosted.toFixed(2)) },
    { label: "POS / F&B", amount: Number(posChargesPosted.toFixed(2)) },
    { label: "Add-ons & Adj.", amount: Number(addonChargesPosted.toFixed(2)) },
    { label: "Extra / Other Charges", amount: Number(otherChargesPosted.toFixed(2)) },
    { label: "Tax & Service", amount: Number(taxChargesPosted.toFixed(2)) },
  ];
  for (const ds of dailyStats) {
    if (ds.label !== "RENT" && Math.abs(ds.amount) < 0.005) continue;
    rows.push({
      ...metaStamp,
      section: "Daily Stat",
      stat_label: ds.label,
      firstname: "",
      lastname: "",
      roomtype: "",
      id_type: "",
      id_no: "",
      roomno: "",
      total_amount: ds.amount,
      rate: 0,
      occupancy: 0,
      cindate: periodStart,
      coutdate: periodEnd,
      source: "",
      payment_method: "",
      product: "",
      category_name: "",
      qty: 0,
      amount: ds.amount,
      nights: periodNights,
      reservation_id: 0,
      state_label: "",
    });
  }

  // 2. Cashier & Deposits rows by payment method
  const sortedMethods = Array.from(allMethods).sort((a, b) => a.localeCompare(b));
  for (const method of sortedMethods) {
    const cAmt = Number((cashierByMethod.get(method) ?? 0).toFixed(2));
    rows.push({
      ...metaStamp,
      section: "Cashier",
      stat_label: method,
      firstname: "",
      lastname: "",
      roomtype: "",
      id_type: "",
      id_no: "",
      roomno: "",
      total_amount: cAmt,
      rate: 0,
      occupancy: 0,
      cindate: periodStart,
      coutdate: periodEnd,
      source: "",
      payment_method: method,
      product: "",
      category_name: "",
      qty: 0,
      amount: cAmt,
      nights: 0,
      reservation_id: 0,
      state_label: "",
    });

    const dAmt = Number((depositsByMethod.get(method) ?? 0).toFixed(2));
    rows.push({
      ...metaStamp,
      section: "Deposit",
      stat_label: method,
      firstname: "",
      lastname: "",
      roomtype: "",
      id_type: "",
      id_no: "",
      roomno: "",
      total_amount: dAmt,
      rate: 0,
      occupancy: 0,
      cindate: periodStart,
      coutdate: periodEnd,
      source: "",
      payment_method: method,
      product: "",
      category_name: "",
      qty: 0,
      amount: dAmt,
      nights: 0,
      reservation_id: 0,
      state_label: "",
    });
  }

  // 3. Item Sales rows (POS / F&B only)
  const sortedItems = Array.from(itemSalesMap.values()).sort(
    (a, b) => b.amount - a.amount
  );
  for (const it of sortedItems) {
    rows.push({
      ...metaStamp,
      section: "Item Sale",
      stat_label: it.product,
      firstname: "",
      lastname: "",
      roomtype: "",
      id_type: "",
      id_no: "",
      roomno: "",
      total_amount: Number(it.amount.toFixed(2)),
      rate: it.qty > 0 ? Number((it.amount / it.qty).toFixed(2)) : 0,
      occupancy: 0,
      cindate: periodStart,
      coutdate: periodEnd,
      source: "",
      payment_method: "",
      product: it.product,
      category_name: it.category,
      account_group_1: it.g1,
      account_group_2: it.g2,
      account_group_3: it.g3,
      product_all_types: it.allTypes,
      qty: Number(it.qty.toFixed(2)),
      amount: Number(it.amount.toFixed(2)),
      nights: 0,
      reservation_id: 0,
      state_label: "",
    });
  }

  // 3b. Extra Charge rows (Add-ons & all other non-POS, non-Room, non-Tax charges)
  const sortedExtras = Array.from(extraChargesMap.values()).sort(
    (a, b) => b.amount - a.amount
  );
  for (const ex of sortedExtras) {
    rows.push({
      ...metaStamp,
      section: "Extra Charge",
      stat_label: ex.product,
      firstname: "",
      lastname: "",
      roomtype: "",
      id_type: "",
      id_no: "",
      roomno: "",
      total_amount: Number(ex.amount.toFixed(2)),
      rate: ex.qty > 0 ? Number((ex.amount / ex.qty).toFixed(2)) : 0,
      occupancy: 0,
      cindate: periodStart,
      coutdate: periodEnd,
      source: "",
      payment_method: "",
      product: ex.product,
      category_name: ex.category,
      qty: Number(ex.qty.toFixed(2)),
      amount: Number(ex.amount.toFixed(2)),
      nights: 0,
      reservation_id: 0,
      state_label: "",
    });
  }

  // 4. Five Guest Movement Lists
  const sortByRoom = (a: NormalizedRow, b: NormalizedRow) =>
    String(a.roomno ?? "").localeCompare(String(b.roomno ?? ""), undefined, {
      numeric: true,
    });
  for (const r of [...inHouseList].sort(sortByRoom)) {
    rows.push(enrichResRow("In-House Guest", r));
  }
  for (const r of [...nextArrivalsList].sort(sortByRoom)) {
    rows.push(enrichResRow("Next Day Arrival", r));
  }
  for (const r of [...nextDeparturesList].sort(sortByRoom)) {
    rows.push(enrichResRow("Next Day Departure", r));
  }
  for (const r of [...cancelNoShowList].sort(sortByRoom)) {
    rows.push(enrichResRow("Cancel / No-Show", r));
  }
  for (const r of [...newResList].sort(sortByRoom)) {
    rows.push(enrichResRow("New Reservation", r));
  }

  // Always emit at least 1 summary row so Night Audit renders cleanly on empty dates
  if (rows.length === 0) {
    rows.push({
      ...metaStamp,
      section: "Summary",
      stat_label: "RENT",
      firstname: "",
      lastname: "",
      roomtype: "",
      id_type: "",
      id_no: "",
      roomno: "",
      total_amount: 0,
      rate: 0,
      occupancy: 0,
      cindate: periodStart,
      coutdate: periodEnd,
      source: "",
      payment_method: "",
      product: "",
      category_name: "",
      qty: 0,
      amount: 0,
      nights: periodNights,
      reservation_id: 0,
      state_label: "",
    });
  }

  return rows;
}

export function buildBreakfastBreakdownRows(input: {
  reservations: NormalizedRow[];
  charges: NormalizedRow[];
  hiddenRoomTypes?: string[];
  targetDate?: string;
  timeZone?: string;
}): NormalizedRow[] {
  const breakfastDate =
    extractYmd(input.targetDate) || getTodayYmd(input.timeZone || "Asia/Phnom_Penh");

  // Deduplicate reservations
  const seenRes = new Set<number>();
  const uniqueRes: NormalizedRow[] = [];
  for (const r of input.reservations) {
    const id = Number(r.id) || 0;
    if (id > 0) {
      if (seenRes.has(id)) continue;
      seenRes.add(id);
    }
    uniqueRes.push(r);
  }

  // Detect any explicit breakfast addons posted on reservation in chargesdb
  const breakfastChargeByRes = new Map<number, boolean>();
  for (const c of input.charges) {
    const rId = Number(c.reservation_id) || 0;
    if (rId <= 0) continue;
    const prod = String(c.product ?? "").toLowerCase();
    if (/breakfast|abf|\bbf\b/.test(prod) && Number(c.amount ?? 0) >= 0) {
      breakfastChargeByRes.set(rId, true);
    }
  }

  // Collect only occupied rooms dynamically
  const activeByRoom = new Map<string, NormalizedRow>();

  for (const r of uniqueRes) {
    const rt = String(r.roomtype ?? "").trim();
    const rm = String(r.roomno ?? "").trim();
    if (!rm || rm === "-" || rm === "—") continue;
    if (isHiddenRoomType(rt, rm, input.hiddenRoomTypes)) continue;
    const st = Number(r.state ?? 0);
    const cin = extractYmd(r.cindate) || "";
    const cout = extractYmd(r.coutdate) || "";

    // Overnight guest eligible for morning breakfast on breakfastDate: cindate < breakfastDate && coutdate >= breakfastDate
    const eligible =
      st !== 3 &&
      st !== 4 &&
      st !== 5 &&
      Boolean(cin) &&
      Boolean(cout) &&
      cin < breakfastDate &&
      cout >= breakfastDate;

    if (eligible) {
      const existing = activeByRoom.get(rm);
      // Prefer checked-in (state 1) over reserved/checked-out if room overlaps
      if (!existing || (Number(existing.state) !== 1 && st === 1)) {
        activeByRoom.set(rm, r);
      }
    }
  }

  const sortedRooms = Array.from(activeByRoom.keys()).sort((a, b) => {
    // Keep numbered hotel rooms before villa codes (01..06 / V.1..V.6) just like the PDF
    const aNum = /^\d{3,}$/.test(a);
    const bNum = /^\d{3,}$/.test(b);
    if (aNum !== bNum) return aNum ? -1 : 1;
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
  });

  const baseTaken = new Set(
    DATASET_DEFINITIONS.breakfast_breakdown.fields.map((f) => f.key)
  );

  return sortedRooms.map((roomNo): NormalizedRow => {
    const res = activeByRoom.get(roomNo)!;

    const note = String(res.usernote ?? "").trim();
    const realAdult = Number(res.nadult ?? 0);
    const realKid = Number(res.nchild ?? 0);
    const resId = Number(res.id ?? 0);
    const cout = extractYmd(res.coutdate) || "";
    const cin = extractYmd(res.cindate) || "";

    const isExplicitRoomOnly =
      /\bno\s*(bf|abf|breakfast)\b|\broom\s*only\b|\bwithout\s*breakfast\b|\bro\s*only\b/i.test(
        note
      ) && !breakfastChargeByRes.has(resId);

    const promoMatch = note.match(/\b\d+%\s*off\s*f\s*&\s*b\b/i);
    const promoNote = promoMatch ? promoMatch[0].toUpperCase() : "";

    const rawCountry = String(res.country ?? "").trim();
    const nationality =
      rawCountry && rawCountry.toLowerCase() !== "unknown" ? rawCountry : "";

    const out: NormalizedRow = {
      breakfast_date: breakfastDate,
      guest_name: String(res.guest_name ?? "").trim(),
      roomno: roomNo,
      real_adult: realAdult,
      real_kid: realKid,
      bf_adult: isExplicitRoomOnly ? 0 : realAdult,
      bf_kid: isExplicitRoomOnly ? 0 : realKid,
      nationality,
      company: String(res.source ?? "").trim() || "Direct",
      promo_note: promoNote,
      coutdate: cout,
      cindate: cin,
      is_checking_out: cout === breakfastDate,
      is_occupied: true,
      breakfast_status: isExplicitRoomOnly ? "Room Only" : "Breakfast Included",
      roomtype: String(res.roomtype ?? "").trim(),
      reservation_id: resId,
      usernote: note,
    };

    for (const [k, v] of Object.entries(res)) {
      const dest = !baseTaken.has(k) ? k : `res_${k}`;
      if (!(dest in out)) out[dest] = v;
    }

    return out;
  });
}

const REV_SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function getYmdWeekdayShort(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return REV_SHORT_WEEKDAYS[dt.getUTCDay()] ?? "";
}

/**
 * Default room types that InnGenius typically marks "Hide from room reports (other rentals)":
 * Desk Folio, Connecting Room aliases, Meeting/Conference, Virtual, Day Use, and unknown entries.
 */
export function isDefaultHiddenRoomType(roomType: string, roomNo = ""): boolean {
  const rt = roomType.trim();
  const rm = roomNo.trim();
  if (!rt || /^unknown[-_\s]/i.test(rt)) return true;
  if (
    /desk\s*folio|virtual|house\s*use|paymaster|connecting\s*room|meeting\s*room|conference|banquet\s*hall|day\s*use/i.test(
      rt
    )
  ) {
    return true;
  }
  if (/^df\d*$/i.test(rm) || /^desk\s*folio/i.test(rm)) return true;
  return false;
}

/**
 * Checks whether a room type / room belongs to "Hide from room reports (other rentals)".
 * If explicit per-property hiddenRoomTypes is configured, uses that list; otherwise falls back cleanly.
 */
export function isHiddenRoomType(
  roomType: string,
  roomNo = "",
  hiddenRoomTypes?: string[]
): boolean {
  const rt = roomType.trim();
  const rm = roomNo.trim();
  if (/^unknown[-_\s]/i.test(rt)) return true;
  if (hiddenRoomTypes !== undefined) {
    const hiddenSet = new Set(
      hiddenRoomTypes.map((s) => s.trim().toLowerCase()).filter(Boolean)
    );
    if (hiddenSet.has(rt.toLowerCase())) return true;
    if (/^df\d*$/i.test(rm) && hiddenSet.has("desk folio")) return true;
    return false;
  }
  return isDefaultHiddenRoomType(rt, rm);
}

export function isRetiredRoomNumber(roomNo: string): boolean {
  const rm = roomNo.trim();
  if (!rm || rm === "-" || rm === "—") return false;
  if (/^\d+\s*[-+]\s*\d+$/.test(rm)) return true;
  return /(^|[\s\-_/])(old|deleted?|to\s+be\s+delete\w*|retired|inactive|closed)([\s\-_/]|$)/i.test(
    rm
  );
}

/**
 * Builds Room Type Analysis and Daily Analysis rows for the Revenue Analysis template:
 * - "Total Room" (formerly "Available" capacity)
 * - "Rented"
 * - "Available" (= Total Room - Rented, placed between Rented and Revenue)
 * - "Revenue", "ADR", "Ocp", "RevPar"
 */
function isInactiveResState(r: NormalizedRow): boolean {
  const st = Number(r.state ?? 0);
  if (st === 3 || st === 4 || st === 5 || st < 0 || st > 2) return true;
  const label = String(r.state_label ?? "").toLowerCase();
  return /cancel|no[-\s]?show|block|ooo/.test(label);
}

function buildDayRange(
  periodStart: string,
  periodEnd: string,
  fallbackDay: string
): string[] {
  const dayList: string[] = [];
  let cursor = periodStart;
  while (cursor <= periodEnd && dayList.length < 400) {
    dayList.push(cursor);
    cursor = addDaysYmd(cursor, 1);
  }
  if (dayList.length === 0) dayList.push(fallbackDay);
  return dayList;
}

function hasValidRoomNumber(roomNo: string): boolean {
  return Boolean(roomNo && roomNo !== "-" && roomNo !== "—");
}

function analyzePropertyInventory(
  reservations: NormalizedRow[],
  hiddenRoomTypes?: string[]
) {
  const seenRes = new Set<number>();
  const uniqueRes: NormalizedRow[] = [];
  for (const r of reservations) {
    const id = Number(r.id) || 0;
    if (id > 0) {
      if (seenRes.has(id)) continue;
      seenRes.add(id);
    }
    uniqueRes.push(r);
  }

  const resById = new Map<number, NormalizedRow>();
  const roomTypeVotes = new Map<string, Map<string, { weight: number; latestCin: string }>>();
  const allPhysicalRooms = new Set<string>();
  const allRoomTypes = new Set<string>();
  const nonHiddenResList: NormalizedRow[] = [];
  const activeResList: NormalizedRow[] = [];

  for (const r of uniqueRes) {
    const resId = Number(r.id) || 0;
    if (resId > 0) resById.set(resId, r);

    const inactive = isInactiveResState(r);
    const rt = String(r.roomtype ?? "").trim() || "Standard";
    const rm = String(r.roomno ?? "").trim();
    if (isHiddenRoomType(rt, rm, hiddenRoomTypes)) continue;

    nonHiddenResList.push(r);
    allRoomTypes.add(rt);
    if (hasValidRoomNumber(rm) && !isRetiredRoomNumber(rm)) {
      allPhysicalRooms.add(rm);
      const cin = extractYmd(r.cindate) || "";
      let votes = roomTypeVotes.get(rm);
      if (!votes) {
        votes = new Map();
        roomTypeVotes.set(rm, votes);
      }
      const cur = votes.get(rt) ?? { weight: 0, latestCin: "" };
      cur.weight += inactive ? 1 : 10;
      if (cin > cur.latestCin) cur.latestCin = cin;
      votes.set(rt, cur);
    }

    if (!inactive) {
      activeResList.push(r);
    }
  }

  const roomsByType = new Map<string, Set<string>>();
  for (const [rm, votes] of roomTypeVotes.entries()) {
    let bestRt = "";
    let bestWeight = -1;
    let bestCin = "";
    for (const [rt, v] of votes.entries()) {
      if (
        v.latestCin > bestCin ||
        (v.latestCin === bestCin && v.weight > bestWeight)
      ) {
        bestRt = rt;
        bestWeight = v.weight;
        bestCin = v.latestCin;
      }
    }
    if (bestRt) {
      const set = roomsByType.get(bestRt) ?? new Set<string>();
      set.add(rm);
      roomsByType.set(bestRt, set);
    }
  }

  return {
    uniqueRes,
    resById,
    nonHiddenResList,
    activeResList,
    allRoomTypes,
    allPhysicalRooms,
    roomsByType,
  };
}

export function buildRevenueAnalysisRows(input: {
  reservations: NormalizedRow[];
  charges: NormalizedRow[];
  hiddenRoomTypes?: string[];
  startDate?: string;
  endDate?: string;
  timeZone?: string;
}): NormalizedRow[] {
  const tz = input.timeZone || "Asia/Phnom_Penh";
  const today = getTodayYmd(tz);
  const rawStart = input.startDate || input.endDate || today;
  const rawEnd = input.endDate || rawStart;
  const periodStart = rawStart <= rawEnd ? rawStart : rawEnd;
  const periodEnd = rawStart <= rawEnd ? rawEnd : rawStart;

  // Build inclusive list of dates [periodStart .. periodEnd]
  const dayList = buildDayRange(periodStart, periodEnd, today);
  const periodNights = dayList.length;

  const { resById, allPhysicalRooms, allRoomTypes, roomsByType, activeResList } =
    analyzePropertyInventory(input.reservations, input.hiddenRoomTypes);

  const typeStats = new Map<string, { rented: number; revenue: number; maxDaily: number }>();
  for (const rt of allRoomTypes) {
    typeStats.set(rt, { rented: 0, revenue: 0, maxDaily: 0 });
  }
  const dailyStats = new Map<string, { rented: number; revenue: number }>();
  for (const d of dayList) {
    dailyStats.set(d, { rented: 0, revenue: 0 });
  }

  // Primary source matching InnGenius Revenue Analysis:
  // count every non-hidden roomRates line by its charge product (room type) and chargedate.
  const seenChg = new Set<string>();
  const dayRentedByTypeMap = new Map<string, Map<string, number>>();
  const hasChargeForResDay = new Set<string>();
  const hasChargeForRoomDay = new Set<string>();

  for (const c of input.charges) {
    const k = `${c.id}|${c.typeofcharge}|${c.tax_id ?? ""}|${c.folioitem_id}|${c.amount}|${c.tax}|${c.product}`;
    if (seenChg.has(k)) continue;
    seenChg.add(k);

    const tc = String(c.typeofcharge ?? "").toLowerCase();
    if (!tc.includes("roomrate")) continue;
    const cd = extractYmd(c.chargedate);
    if (!cd || cd < periodStart || cd > periodEnd) continue;

    const resId = Number(c.reservation_id ?? 0);
    const linkedRes = resId > 0 ? resById.get(resId) : undefined;
    // Never count Cancelled (state 5), No-Show (state 4), or Blocked/OOO (state 3)
    if (linkedRes && isInactiveResState(linkedRes)) {
      if (resId > 0) hasChargeForResDay.add(`${resId}|${cd}`);
      continue;
    }
    const rawProduct = String(c.product ?? "").trim();
    const rt = rawProduct || String(linkedRes?.roomtype ?? "").trim() || "Standard";
    const linkedRm = String(linkedRes?.roomno ?? "").trim();

    if (
      isHiddenRoomType(rt, "", input.hiddenRoomTypes) ||
      (!rawProduct &&
        linkedRes &&
        isHiddenRoomType(String(linkedRes.roomtype ?? ""), linkedRm, input.hiddenRoomTypes))
    ) {
      if (resId > 0) hasChargeForResDay.add(`${resId}|${cd}`);
      continue;
    }

    const amt = Number(c.amount ?? 0);
    allRoomTypes.add(rt);

    if (resId > 0) {
      hasChargeForResDay.add(`${resId}|${cd}`);
    }
    if (linkedRm && linkedRm !== "-" && linkedRm !== "—") {
      hasChargeForRoomDay.add(`${linkedRm}|${cd}`);
    }

    const ts = typeStats.get(rt) ?? { rented: 0, revenue: 0, maxDaily: 0 };
    ts.rented += 1;
    ts.revenue += amt;
    typeStats.set(rt, ts);

    let dayMap = dayRentedByTypeMap.get(cd);
    if (!dayMap) {
      dayMap = new Map<string, number>();
      dayRentedByTypeMap.set(cd, dayMap);
    }
    dayMap.set(rt, (dayMap.get(rt) ?? 0) + 1);

    const ds = dailyStats.get(cd);
    if (ds) {
      ds.rented += 1;
      ds.revenue += amt;
    }
  }

  // Prefer Checked-In (state 1) before Checked-Out (2) or Pending (0) when falling back for uncharged nights
  activeResList.sort((a, b) => {
    const sa = Number(a.state ?? 0);
    const sb = Number(b.state ?? 0);
    const rank = (s: number) => (s === 1 ? 0 : s === 2 ? 1 : 2);
    return rank(sa) - rank(sb);
  });

  // Fallback for active reservation nights missing from fetched chargesdb pages (e.g. older pages beyond fetch limit)
  for (const d of dayList) {
    const seenRoomOnDay = new Set<string>();
    let dayMap = dayRentedByTypeMap.get(d);
    if (!dayMap) {
      dayMap = new Map<string, number>();
      dayRentedByTypeMap.set(d, dayMap);
    }

    for (const r of activeResList) {
      const cin = extractYmd(r.cindate);
      const cout = extractYmd(r.coutdate);
      if (!cin || !cout) continue;
      const staysOnDay = cin === cout ? d === cin : d >= cin && d < cout;
      if (!staysOnDay) continue;

      const resId = Number(r.id ?? 0);
      const rm = String(r.roomno ?? "").trim();
      const hasValidRoom = Boolean(rm && rm !== "-" && rm !== "—");
      const rateKey = `${resId}|${d}`;
      const roomDayKey = hasValidRoom ? `${rm}|${d}` : "";

      if (resId > 0 && hasChargeForResDay.has(rateKey)) continue;
      if (roomDayKey && hasChargeForRoomDay.has(roomDayKey)) continue;

      const dedupeKey = hasValidRoom
        ? `rm:${rm}`
        : `res:${resId || Math.random()}`;
      if (seenRoomOnDay.has(dedupeKey)) continue;
      seenRoomOnDay.add(dedupeKey);

      const rt = String(r.roomtype ?? "").trim() || "Standard";
      const nightRev = Number(r.avg_rate ?? 0);

      const ts = typeStats.get(rt) ?? { rented: 0, revenue: 0, maxDaily: 0 };
      ts.rented += 1;
      ts.revenue += nightRev;
      typeStats.set(rt, ts);

      dayMap.set(rt, (dayMap.get(rt) ?? 0) + 1);

      const ds = dailyStats.get(d)!;
      ds.rented += 1;
      ds.revenue += nightRev;
    }

    for (const [rt, cnt] of dayMap.entries()) {
      const ts = typeStats.get(rt);
      if (ts && cnt > ts.maxDaily) ts.maxDaily = cnt;
    }
  }

  // Compute physical room count per type and hotel total (do not let split-charge counts exceed detected inventory)
  const roomsCountByType = new Map<string, number>();
  let totalPhysicalRooms = 0;
  for (const rt of allRoomTypes) {
    const detected = roomsByType.get(rt)?.size ?? 0;
    const fallbackMax = typeStats.get(rt)?.maxDaily ?? 0;
    const count = detected > 0 ? detected : fallbackMax;
    if (count === 0 && (typeStats.get(rt)?.rented ?? 0) === 0 && (typeStats.get(rt)?.revenue ?? 0) === 0) {
      continue;
    }
    const finalCount = Math.max(1, count);
    roomsCountByType.set(rt, finalCount);
    totalPhysicalRooms += finalCount;
  }
  totalPhysicalRooms = Math.max(allPhysicalRooms.size, totalPhysicalRooms);

  const sortedTypes = Array.from(roomsCountByType.keys()).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
  );

  const rows: NormalizedRow[] = [];

  for (const rt of sortedTypes) {
    const roomsCount = roomsCountByType.get(rt) ?? 1;
    const totalRoom = roomsCount * periodNights;
    const st = typeStats.get(rt) ?? { rented: 0, revenue: 0, maxDaily: 0 };
    const rented = st.rented;
    const available = totalRoom - rented;
    const revenue = Number(st.revenue.toFixed(2));
    const adr = rented > 0 ? Number((revenue / rented).toFixed(2)) : 0;
    const ocp = totalRoom > 0 ? Number(((rented / totalRoom) * 100).toFixed(1)) : 0;
    const revpar = totalRoom > 0 ? Number((revenue / totalRoom).toFixed(2)) : 0;

    rows.push({
      section: "Room Type Analysis",
      room_type: rt,
      date: periodStart,
      day_name: "",
      rooms_count: roomsCount,
      total_room: totalRoom,
      rented,
      available,
      revenue,
      adr,
      ocp,
      revpar,
      nights: periodNights,
      period_start: periodStart,
      period_end: periodEnd,
      physical_rooms: totalPhysicalRooms,
    });
  }

  for (const d of dayList) {
    const ds = dailyStats.get(d) ?? { rented: 0, revenue: 0 };
    const totalRoom = totalPhysicalRooms;
    const rented = ds.rented;
    const available = totalRoom - rented;
    const revenue = Number(ds.revenue.toFixed(2));
    const adr = rented > 0 ? Number((revenue / rented).toFixed(2)) : 0;
    const ocp = totalRoom > 0 ? Number(((rented / totalRoom) * 100).toFixed(1)) : 0;
    const revpar = totalRoom > 0 ? Number((revenue / totalRoom).toFixed(2)) : 0;

    rows.push({
      section: "Daily Analysis",
      room_type: "",
      date: d,
      day_name: getYmdWeekdayShort(d),
      rooms_count: totalRoom,
      total_room: totalRoom,
      rented,
      available,
      revenue,
      adr,
      ocp,
      revpar,
      nights: periodNights,
      period_start: periodStart,
      period_end: periodEnd,
      physical_rooms: totalPhysicalRooms,
    });
  }

  return rows;
}

/**
 * Builds daily OPERA-style History and Forecast rows from InnGenius data:
 * - Splits days before `today` into "History" and >= `today` into "Forecast"
 * - Excludes hidden/pseudo room types and Cancelled (5) bookings
 * - Excludes Day Use & No-Show from Occ.% and ADR; includes House Use in Occ.% & ADR
 * - Excludes OOO / Blocked rooms (state 3) from Occ.% denominator
 * - Computes Net Room Revenue using net `roomRates` lines (excluding `_tax_percentage`)
 */
export function buildHistoryForecastRows(input: {
  reservations: NormalizedRow[];
  charges: NormalizedRow[];
  hiddenRoomTypes?: string[];
  startDate?: string;
  endDate?: string;
  timeZone?: string;
}): NormalizedRow[] {
  const tz = input.timeZone || "Asia/Phnom_Penh";
  const today = getTodayYmd(tz);
  const rawStart = input.startDate || addDaysYmd(today, -14);
  const rawEnd = input.endDate || addDaysYmd(today, 15);
  const periodStart = rawStart <= rawEnd ? rawStart : rawEnd;
  const periodEnd = rawStart <= rawEnd ? rawEnd : rawStart;

  const dayList = buildDayRange(periodStart, periodEnd, today);
  const periodNights = dayList.length;

  const { resById, nonHiddenResList, activeResList, allPhysicalRooms, roomsByType } =
    analyzePropertyInventory(input.reservations, input.hiddenRoomTypes);

  // Derive consistent hotel physical capacity (matches Revenue Analysis)
  let totalPhysicalRooms = allPhysicalRooms.size;
  let byTypeSum = 0;
  for (const rms of roomsByType.values()) {
    byTypeSum += rms.size;
  }
  totalPhysicalRooms = Math.max(totalPhysicalRooms, byTypeSum);

  // Prefer Checked-In (1) -> Checked-Out (2) -> Pending (0) when deduplicating room nights
  const sortedActive = [...activeResList].sort((a, b) => {
    const rank = (s: number) => (s === 1 ? 0 : s === 2 ? 1 : 2);
    return rank(Number(a.state ?? 0)) - rank(Number(b.state ?? 0));
  });

  // Collect Net Room Revenue from chargesdb `roomRates` lines (strictly excluding `_tax_percentage`)
  const seenChg = new Set<string>();
  const chargeRevByDay = new Map<string, number>();
  const hasChargeForResDay = new Set<string>();
  const hasChargeForRoomDay = new Set<string>();

  for (const c of input.charges) {
    const k = `${c.id}|${c.typeofcharge}|${c.tax_id ?? ""}|${c.folioitem_id}|${c.amount}|${c.tax}|${c.product}`;
    if (seenChg.has(k)) continue;
    seenChg.add(k);

    const tc = String(c.typeofcharge ?? "").trim().toLowerCase();
    if (tc !== "roomrates") continue;

    const cd = extractYmd(c.chargedate);
    if (!cd || cd < periodStart || cd > periodEnd) continue;

    const resId = Number(c.reservation_id ?? 0);
    const linkedRes = resId > 0 ? resById.get(resId) : undefined;
    if (linkedRes && isInactiveResState(linkedRes)) {
      if (resId > 0) hasChargeForResDay.add(`${resId}|${cd}`);
      continue;
    }

    const rawProduct = String(c.product ?? "").trim();
    const rt = rawProduct || String(linkedRes?.roomtype ?? "").trim() || "Standard";
    const linkedRm = String(linkedRes?.roomno ?? "").trim();
    if (
      isHiddenRoomType(rt, "", input.hiddenRoomTypes) ||
      (!rawProduct &&
        linkedRes &&
        isHiddenRoomType(String(linkedRes.roomtype ?? ""), linkedRm, input.hiddenRoomTypes))
    ) {
      if (resId > 0) hasChargeForResDay.add(`${resId}|${cd}`);
      continue;
    }

    // Exclude Day Use bookings from Net Room Revenue / ADR per report rules
    if (linkedRes) {
      const lCin = extractYmd(linkedRes.cindate);
      const lCout = extractYmd(linkedRes.coutdate);
      if (lCin && lCout && lCin === lCout) {
        if (resId > 0) hasChargeForResDay.add(`${resId}|${cd}`);
        continue;
      }
    }

    if (resId > 0) hasChargeForResDay.add(`${resId}|${cd}`);
    if (hasValidRoomNumber(linkedRm)) hasChargeForRoomDay.add(`${linkedRm}|${cd}`);

    chargeRevByDay.set(cd, (chargeRevByDay.get(cd) ?? 0) + Number(c.amount ?? 0));
  }

  return dayList.map((d) => {
    const seenStayKeys = new Set<string>();
    const seenArrKeys = new Set<string>();
    const seenDepKeys = new Set<string>();
    const seenDayUseKeys = new Set<string>();
    const seenOooKeys = new Set<string>();
    const seenNoShowKeys = new Set<string>();

    let arrRooms = 0;
    let depRooms = 0;
    let compRooms = 0;
    let houseUse = 0;
    let deductIndiv = 0;
    const nonDedIndiv = 0;
    let deductGroup = 0;
    const nonDedGroup = 0;
    let dayUseRooms = 0;
    let noShowRooms = 0;
    let oooRooms = 0;
    let adlChl = 0;
    let roomRevenue = chargeRevByDay.get(d) ?? 0;

    // 1. OOO (state 3) and No-Show (state 4) from non-hidden reservations
    for (const r of nonHiddenResList) {
      const st = Number(r.state ?? 0);
      const cin = extractYmd(r.cindate);
      const cout = extractYmd(r.coutdate);
      if (!cin) continue;

      const resId = Number(r.id ?? 0);
      const rm = String(r.roomno ?? "").trim();
      const validRm = hasValidRoomNumber(rm);
      const dedupeKey = validRm ? `rm:${rm}` : `res:${resId || Math.random()}`;

      if (st === 3) {
        const effCout = cout || addDaysYmd(cin, 1);
        const onDay = cin === effCout ? d === cin : d >= cin && d < effCout;
        if (onDay && !seenOooKeys.has(dedupeKey)) {
          seenOooKeys.add(dedupeKey);
          oooRooms += 1;
        }
      } else if (st === 4 && cin === d && !seenNoShowKeys.has(`res:${resId || dedupeKey}`)) {
        seenNoShowKeys.add(`res:${resId || dedupeKey}`);
        noShowRooms += 1;
      }
    }

    // 2. Active confirmed stays, arrivals, departures, day use, segments, and pax
    for (const r of sortedActive) {
      const cin = extractYmd(r.cindate);
      const cout = extractYmd(r.coutdate);
      if (!cin || !cout) continue;

      const resId = Number(r.id ?? 0);
      const rm = String(r.roomno ?? "").trim();
      const validRm = hasValidRoomNumber(rm);
      const dedupeKey = validRm ? `rm:${rm}` : `res:${resId || Math.random()}`;

      // Same-day check-in/out = Day Use
      if (cin === cout) {
        if (cin === d && !seenDayUseKeys.has(`res:${resId || dedupeKey}`)) {
          seenDayUseKeys.add(`res:${resId || dedupeKey}`);
          dayUseRooms += 1;
        }
        continue;
      }

      if (cin === d && !seenArrKeys.has(dedupeKey)) {
        seenArrKeys.add(dedupeKey);
        arrRooms += 1;
      }
      if (cout === d && !seenDepKeys.has(`dep:${resId || dedupeKey}`)) {
        seenDepKeys.add(`dep:${resId || dedupeKey}`);
        depRooms += 1;
      }

      // Overnight stay on date d
      if (d < cin || d >= cout) continue;
      if (seenStayKeys.has(dedupeKey)) continue;
      seenStayKeys.add(dedupeKey);

      const src = String(r.source ?? "").trim().toLowerCase();
      const isComp = /\bcomp\b|complimentary/.test(src);
      const isHouse = /house\s*use/.test(src);
      const isGroup =
        String(r.party ?? "").toLowerCase() === "true" || Number(r.party_id ?? 0) > 0;

      if (isComp) compRooms += 1;
      if (isHouse) houseUse += 1;
      if (isGroup) deductGroup += 1;
      else deductIndiv += 1;

      adlChl += Math.max(0, Number(r.nadult ?? 0) + Number(r.nchild ?? 0));

      // Fallback revenue from reservation avg_rate only when chargesdb lacks a roomRates row
      const hasResChg = resId > 0 && hasChargeForResDay.has(`${resId}|${d}`);
      const hasRoomChg = validRm && hasChargeForRoomDay.has(`${rm}|${d}`);
      if (!hasResChg && !hasRoomChg && !isComp && !isHouse) {
        roomRevenue += Number(r.avg_rate ?? 0);
      }
    }

    const totalOcc = deductIndiv + nonDedIndiv + deductGroup + nonDedGroup;
    const denominatorRooms = Math.max(
      totalOcc,
      Math.max(0, totalPhysicalRooms - oooRooms)
    );
    const occPct =
      denominatorRooms > 0
        ? Number(((totalOcc / denominatorRooms) * 100).toFixed(2))
        : 0;
    const roundedRev = Number(roomRevenue.toFixed(2));
    const adr = totalOcc > 0 ? Number((roundedRev / totalOcc).toFixed(2)) : 0;

    return {
      section: d < today ? "History" : "Forecast",
      date: d,
      day_name: getYmdWeekdayShort(d),
      total_occ: totalOcc,
      arr_rooms: arrRooms,
      comp_rooms: compRooms,
      house_use: houseUse,
      deduct_indiv: deductIndiv,
      non_ded_indiv: nonDedIndiv,
      deduct_group: deductGroup,
      non_ded_group: nonDedGroup,
      occ_pct: occPct,
      room_revenue: roundedRev,
      adr,
      dep_rooms: depRooms,
      day_use_rooms: dayUseRooms,
      no_show_rooms: noShowRooms,
      ooo_rooms: oooRooms,
      adl_chl: adlChl,
      available_rooms: denominatorRooms,
      physical_rooms: totalPhysicalRooms,
      today_ymd: today,
      period_start: periodStart,
      period_end: periodEnd,
      nights: periodNights,
    };
  });
}

export function isOnlyGarbledQuestionMarks(val: string): boolean {
  const t = val.trim();
  return t.length >= 2 && /^[\?\s\-\/]+$/.test(t) && t.includes("?");
}

export function applyPropertyTextOverrides(
  rows: NormalizedRow[],
  overrides?: Record<string, string>
): NormalizedRow[] {
  const map = overrides ?? {};
  const hasOverrides = Object.keys(map).length > 0;

  return rows.map((row) => {
    let mutated = false;
    const copy: NormalizedRow = { ...row };

    const pid = Number(row.product_id ?? 0);
    const pcode = String(row.product_code ?? "").trim();
    const catId = Number(row.category_id ?? 0);

    for (const prodField of ["product_name", "product"] as const) {
      if (!(prodField in copy)) continue;
      const raw = String(copy[prodField] ?? "");
      if (!raw || raw === "—") continue;
      const mapped =
        (pid > 0 ? map[`id:${pid}`] : undefined) ||
        (pcode ? map[`code:${pcode}`] : undefined) ||
        map[raw] ||
        map[raw.trim()];
      if (mapped) {
        copy[prodField] = mapped;
        if (copy.line_type === "Item" && "description" in copy) {
          copy.description = mapped;
        }
        mutated = true;
      } else if (pcode && isOnlyGarbledQuestionMarks(raw)) {
        const tagged = `[${pcode}] ${raw.trim()}`;
        copy[prodField] = tagged;
        if (copy.line_type === "Item" && "description" in copy) {
          copy.description = tagged;
        }
        mutated = true;
      }
    }

    if ("category_name" in copy) {
      const rawCat = String(copy.category_name ?? "");
      const mappedCat =
        (catId > 0 ? map[`cat:${catId}`] : undefined) ||
        map[rawCat] ||
        map[rawCat.trim()];
      if (mappedCat) {
        copy.category_name = mappedCat;
        mutated = true;
      }
    }

    if (hasOverrides) {
      for (const field of [
        "guest_name",
        "guestname",
        "firstname",
        "lastname",
        "tax",
        "source",
        "description",
        "usernote",
      ] as const) {
        if (!(field in copy)) continue;
        const raw = String(copy[field] ?? "");
        if (!raw) continue;
        const mapped = map[raw] || map[raw.trim()];
        if (mapped) {
          copy[field] = mapped;
          mutated = true;
        }
      }
    }

    return mutated ? copy : row;
  });
}

export const DEFAULT_REPORT_TEMPLATES: ReportTemplate[] = [
  {
    id: "tpl-pos-check-detail",
    name: "POS Check Detail (Bills per Day)",
    description:
      "POS-only bill-by-bill report (Check 1, Check 2, Check 3...) showing each folio's items, quantities, prices, discounts, extended amounts, settlement/Bill-to-Room lines, and total checks per day.",
    category: "Sales & POS",
    dataset: "pos_checks",
    propertyIds: [],
    clientVisible: true,
    dateField: "check_date",
    defaultDatePreset: "today",
    visibleColumns: [
      "item_code",
      "description",
      "check_date",
      "check_time",
      "qty",
      "unit_price",
      "discounts",
      "extended_amt",
    ],
    columnAliases: {},
    quickFilterFields: [
      "employee",
      "pos_point_name",
      "category_name",
      "settlement_method",
      "product_name",
    ],
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: null,
    chart: { type: "bar", xField: "check_date", yField: "item_sales_amount", aggregation: "sum" },
    kpis: [
      { id: "k1", label: "Total Folios (Bills)", field: "folio_id", aggregation: "distinct", format: "number" },
      { id: "k2", label: "Total Items Sold", field: "qty", aggregation: "sum", format: "number" },
      { id: "k3", label: "Total POS Sales", field: "item_sales_amount", aggregation: "sum", format: "currency" },
      { id: "k4", label: "Total Discounts", field: "discounts", aggregation: "sum", format: "currency" },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-night-audit",
    name: "Night Audit Report",
    description:
      "Full dynamic Night Audit summary with 12 KPIs (In House, Arrivals, Departures, Revenue, ADR, REVPAR, Room Charges, Room x Nights, Cancel/NoShow, New Res.), Room Availability chart, Daily Statistics, Cashier & Deposits by payment method, Item Sales, and all 5 guest movement lists.",
    category: "Accounting & Audit",
    dataset: "night_audit",
    propertyIds: [],
    clientVisible: true,
    dateField: "audit_date",
    defaultDatePreset: "today",
    visibleColumns: [
      "section",
      "firstname",
      "lastname",
      "roomtype",
      "roomno",
      "total_amount",
      "rate",
      "occupancy",
      "cindate",
      "coutdate",
      "source",
    ],
    columnAliases: {},
    quickFilterFields: [
      "section",
      "roomtype",
      "source",
      "payment_method",
      "category_name",
      "state_label",
    ],
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: null,
    chart: { type: "none", xField: "section", yField: "total_amount", aggregation: "sum" },
    kpis: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-breakfast-breakdown",
    name: "List Breakfast Breakdown",
    description:
      "Daily kitchen & restaurant breakfast list matching every room, guest name, Real of Pax (Adult / Kid), Breakfast Include (Adult / Kid), Nationality, Company, promo remarks, and highlighted check-out dates.",
    category: "Guest & Housekeeping",
    dataset: "breakfast_breakdown",
    propertyIds: [],
    clientVisible: true,
    dateField: "breakfast_date",
    defaultDatePreset: "today",
    visibleColumns: [
      "guest_name",
      "roomno",
      "real_adult",
      "real_kid",
      "bf_adult",
      "bf_kid",
      "nationality",
      "company",
      "coutdate",
    ],
    columnAliases: {},
    quickFilterFields: [
      "breakfast_status",
      "company",
      "nationality",
      "is_checking_out",
      "is_occupied",
      "roomtype",
    ],
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: null,
    chart: { type: "none", xField: "company", yField: "bf_adult", aggregation: "sum" },
    kpis: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-pos-product-catalog",
    name: "POS Product Catalog (All Items)",
    description:
      "Complete live POS product menu for each property — showing outlet, category, code, product, multi-type account groups (synced with Google Sheets), price (excl. & incl. tax), toppings, tax, and service charge.",
    category: "Sales & POS",
    dataset: "FullProductList",
    propertyIds: [],
    clientVisible: true,
    dateField: "modified_day",
    defaultDatePreset: "all",
    visibleColumns: [
      "pos_point_name",
      "category_name",
      "product_code",
      "product_name",
      "account_code",
      "account_group_1",
      "account_group_2",
      "account_group_3",
      "product_all_types",
      "price_excluding_tax",
      "tax_only_label",
      "tax_only_amount",
      "service_charge_label",
      "service_charge_amount",
      "price_including_percentage_tax",
      "toppings_summary",
      "sheet_sync_status",
      "product_enabled",
    ],
    columnAliases: {},
    quickFilterFields: [
      "product_all_types",
      "account_group_1",
      "account_group_2",
      "account_group_3",
      "pos_point_name",
      "category_name",
      "account_code",
      "sheet_sync_status",
      "product_enabled",
      "has_toppings",
    ],
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: { field: "pos_point_name", desc: false },
    chart: {
      type: "bar",
      xField: "category_name",
      yField: "price_including_percentage_tax",
      aggregation: "count",
    },
    kpis: [
      { id: "p1", label: "Total Products", field: "product_id", aggregation: "distinct", format: "number" },
      { id: "p2", label: "POS Outlets", field: "pos_point_name", aggregation: "distinct", format: "number" },
      { id: "p3", label: "Categories", field: "category_name", aggregation: "distinct", format: "number" },
      { id: "p4", label: "Avg Price (Incl. Tax)", field: "price_including_percentage_tax", aggregation: "avg", format: "currency" },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-revenue-analysis",
    name: "Revenue Analysis",
    description:
      "Room Type Analysis and Daily Analysis with Total Room, Rented, Available (Total Room - Rented), Revenue, ADR, Occupancy %, and RevPAR.",
    category: "Accounting & Audit",
    dataset: "revenue_analysis",
    propertyIds: [],
    clientVisible: true,
    dateField: "date",
    defaultDatePreset: "this_month",
    visibleColumns: [
      "section",
      "room_type",
      "date",
      "day_name",
      "total_room",
      "rented",
      "available",
      "revenue",
      "adr",
      "ocp",
      "revpar",
    ],
    columnAliases: {},
    quickFilterFields: ["section", "room_type", "day_name"],
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: null,
    chart: { type: "none", xField: "date", yField: "revenue", aggregation: "sum" },
    kpis: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-history-forecast",
    name: "History and Forecast",
    description:
      "OPERA-style daily History and Forecast breakdown showing Occupied Rooms, Arrivals, Departures, Individual vs Group segments, Comp, House Use, Occupancy %, Net Room Revenue, Average Rate (ADR), Day Use, No-Show, Out-of-Order (OOO), and Adults & Children.",
    category: "Accounting & Audit",
    dataset: "history_forecast",
    propertyIds: [],
    clientVisible: true,
    dateField: "date",
    defaultDatePreset: "history_forecast_30",
    visibleColumns: [
      "section",
      "date",
      "day_name",
      "total_occ",
      "arr_rooms",
      "comp_rooms",
      "house_use",
      "deduct_indiv",
      "non_ded_indiv",
      "deduct_group",
      "non_ded_group",
      "occ_pct",
      "room_revenue",
      "adr",
      "dep_rooms",
      "day_use_rooms",
      "no_show_rooms",
      "ooo_rooms",
      "adl_chl",
    ],
    columnAliases: {},
    quickFilterFields: ["section", "day_name"],
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: null,
    chart: { type: "none", xField: "date", yField: "room_revenue", aggregation: "sum" },
    kpis: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

const LEGACY_STATIC_IDS = new Set([
  "tpl-daily-funds",
  "tpl-reservations-channel",
  "tpl-charges-revenue",
  "tpl-product-catalog",
  "tpl-shift-log",
]);

export function isTemplateVisibleForProperty(
  tpl: Pick<ReportTemplate, "clientVisible" | "propertyIds" | "hiddenPropertyIds">,
  propertyId?: string | null,
  options?: { clientOnly?: boolean }
): boolean {
  if (options?.clientOnly && !tpl.clientVisible) return false;
  if (!propertyId) return true;
  if (
    Array.isArray(tpl.hiddenPropertyIds) &&
    tpl.hiddenPropertyIds.includes(propertyId)
  ) {
    return false;
  }
  if (Array.isArray(tpl.propertyIds) && tpl.propertyIds.length > 0) {
    return tpl.propertyIds.includes(propertyId);
  }
  return true;
}

export function isLegacyRemovedTemplateId(id: string): boolean {
  return (
    id.startsWith("tpl-combined-") ||
    id.startsWith("tpl-ig-") ||
    LEGACY_STATIC_IDS.has(id)
  );
}
