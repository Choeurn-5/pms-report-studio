import { addDaysYmd, diffDaysYmd, extractYmd, getTodayYmd } from "@/lib/dates";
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
  pos_checks: ["chargesdb", "paymentsdb", "FullProductList", "reservationdetaileddb"],
};

export function isCombinedDataset(key: DatasetKey): key is CombinedDatasetKey {
  return (
    key === "combined_ledger" ||
    key === "combined_reservations" ||
    key === "combined_shifts" ||
    key === "combined_daily" ||
    key === "pos_checks"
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
      { key: "price_excluding_tax", label: "Price (Excl. Tax)", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "price_including_percentage_tax", label: "Price (Incl. Tax)", type: "currency", defaultVisible: true, aggregatable: true },
      { key: "percentage_tax_rate", label: "Tax %", type: "number", defaultVisible: true, aggregatable: true },
      { key: "tax_ids", label: "Tax IDs", type: "string", defaultVisible: false, filterable: true },
      { key: "tax_names", label: "Tax Labels", type: "string", defaultVisible: false, filterable: true },
      { key: "tax_values", label: "Tax Values", type: "string", defaultVisible: false, filterable: true },
      { key: "tax_types", label: "Tax Types", type: "string", defaultVisible: false, filterable: true },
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
      { key: "reservation_id", label: "Reservation ID", type: "number", defaultVisible: false, filterable: true },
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

/**
 * Merges static dataset schema with any extra keys discovered dynamically from live PMS rows
 * and attaches sourceGroup labels so Admin can filter/pick every single variable cleanly.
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
      taggedFields.push({
        key,
        label,
        type: inferredType,
        sourceGroup: "Discovered",
        defaultVisible: false,
        filterable: true,
        groupable: inferredType === "string" || inferredType === "date" || inferredType === "boolean",
        aggregatable: inferredType === "number",
      });
      if (
        (inferredType === "date" || inferredType === "datetime") &&
        !knownDateKeys.has(key)
      ) {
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
          price_excluding_tax: Number(num(d.price_excluding_tax).toFixed(2)),
          price_including_percentage_tax: Number(
            num(d.price_including_percentage_tax).toFixed(2)
          ),
          percentage_tax_rate: Number(num(d.percentage_tax_rate).toFixed(2)),
          tax_ids: str(d.tax_ids),
          tax_names: str(d.tax_names),
          tax_values: str(d.tax_values),
          tax_types: str(d.tax_types),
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
  startDate?: string;
  endDate?: string;
}): NormalizedRow[] {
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
    }[];
    settlementLines: {
      itemCode: string;
      description: string;
      extendedAmt: number;
      time: string;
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
      };

      if (isTax) {
        bucket.taxAmount += amt;
      } else {
        bucket.baseAmount += amt;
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
        .map((b) => extractHms(b.dateCreated))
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
        time: payTime || extractHms(b.dateCreated) || checkTime,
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
      rows.push({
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
      });
    }

    for (const s of f.settlementLines) {
      rows.push({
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
      });
    }
  });

  return rows;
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
    defaultDatePreset: "last_30_days",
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
      "bill_type",
      "room_no",
      "check_date",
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
    id: "tpl-combined-ledger",
    name: "All-in-One PMS Master Report (Combined)",
    description:
      "Unified ledger combining Shift Start/Ends, Funds Transactions, Detailed Reservations, Product & Service Charges, and Product Catalog.",
    category: "Combined",
    dataset: "combined_ledger",
    propertyIds: [],
    clientVisible: true,
    dateField: "activity_date",
    defaultDatePreset: "last_30_days",
    visibleColumns: [
      "entry_type",
      "activity_date",
      "shiftname",
      "reservation_id",
      "guest_name",
      "roomno",
      "roomtype",
      "source",
      "paytype",
      "paymenttype",
      "product_name",
      "charge_amount",
      "collect",
      "deposit",
      "withdraw",
      "net_cash_flow",
      "staff_user",
    ],
    columnAliases: {},
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: { field: "activity_date", desc: true },
    chart: { type: "bar", xField: "source", yField: "net_cash_flow", aggregation: "sum" },
    kpis: [
      { id: "k1", label: "Total Charges", field: "charge_amount", aggregation: "sum", format: "currency" },
      { id: "k2", label: "Funds Collected", field: "collect", aggregation: "sum", format: "currency" },
      { id: "k3", label: "Net Cash Flow", field: "net_cash_flow", aggregation: "sum", format: "currency" },
      { id: "k4", label: "Combined Entries", field: "entry_uid", aggregation: "count", format: "number" },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-combined-reservations",
    name: "360° Reservations + Charges + Funds",
    description:
      "Every reservation joined with itemized room/tax/POS charges, total funds collected, payment methods, and shifts.",
    category: "Combined",
    dataset: "combined_reservations",
    propertyIds: [],
    clientVisible: true,
    dateField: "cindate",
    defaultDatePreset: "last_30_days",
    visibleColumns: [
      "id",
      "cindate",
      "coutdate",
      "nights",
      "roomno",
      "roomtype",
      "guest_name",
      "source",
      "room_charges",
      "tax_charges",
      "other_charges",
      "total_charges",
      "net_paid",
      "balance",
      "payment_methods",
      "shift_names",
    ],
    columnAliases: {},
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: { field: "cindate", desc: true },
    chart: { type: "bar", xField: "source", yField: "total_charges", aggregation: "sum" },
    kpis: [
      { id: "k1", label: "Total Charges", field: "total_charges", aggregation: "sum", format: "currency" },
      { id: "k2", label: "Net Paid", field: "net_paid", aggregation: "sum", format: "currency" },
      { id: "k3", label: "PMS Balance", field: "balance", aggregation: "sum", format: "currency" },
      { id: "k4", label: "Reservations", field: "id", aggregation: "count", format: "number" },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-combined-shifts",
    name: "Shift Start/Ends + Funds Cashflow",
    description:
      "Each shift activation joined with all funds collected, deposits, withdrawals, and payment methods during that shift.",
    category: "Combined",
    dataset: "combined_shifts",
    propertyIds: [],
    clientVisible: true,
    dateField: "started_day",
    defaultDatePreset: "last_30_days",
    visibleColumns: [
      "id",
      "shiftname",
      "active",
      "startedat",
      "staff_user",
      "tx_count",
      "total_collect",
      "total_deposit",
      "total_withdraw",
      "net_cashflow",
      "payment_methods",
      "reservations_touched",
    ],
    columnAliases: {},
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: { field: "startedat", desc: true },
    chart: { type: "bar", xField: "shiftname", yField: "net_cashflow", aggregation: "sum" },
    kpis: [
      { id: "k1", label: "Total Collect", field: "total_collect", aggregation: "sum", format: "currency" },
      { id: "k2", label: "Net Cashflow", field: "net_cashflow", aggregation: "sum", format: "currency" },
      { id: "k3", label: "Transactions", field: "tx_count", aggregation: "sum", format: "number" },
      { id: "k4", label: "Shifts", field: "id", aggregation: "count", format: "number" },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-daily-funds",
    name: "Funds & Payment Methods Summary",
    description: "Collections, deposits, withdrawals, and net cashflow grouped or filtered by payment method (ABA, Cash, Card).",
    category: "Finance",
    dataset: "paymentsdb",
    propertyIds: [],
    clientVisible: true,
    dateField: "date_day",
    defaultDatePreset: "last_30_days",
    visibleColumns: [
      "id",
      "date",
      "paymenttype",
      "paytype",
      "guestname",
      "room",
      "collect",
      "deposit",
      "withdraw",
      "net_amount",
      "staff_user",
      "description",
    ],
    columnAliases: {},
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: { field: "date", desc: true },
    chart: { type: "bar", xField: "paytype", yField: "net_amount", aggregation: "sum" },
    kpis: [
      { id: "k1", label: "Total Collected", field: "collect", aggregation: "sum", format: "currency" },
      { id: "k2", label: "Total Deposits", field: "deposit", aggregation: "sum", format: "currency" },
      { id: "k3", label: "Withdrawals", field: "withdraw", aggregation: "sum", format: "currency" },
      { id: "k4", label: "Net Cashflow", field: "net_amount", aggregation: "sum", format: "currency" },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-reservations-channel",
    name: "Reservations & Channel Performance",
    description: "Detailed bookings with nights, ADR, estimated room revenue, payments, and outstanding balance.",
    category: "Reservations",
    dataset: "reservationdetaileddb",
    propertyIds: [],
    clientVisible: true,
    dateField: "cindate",
    defaultDatePreset: "last_30_days",
    visibleColumns: [
      "id",
      "cindate",
      "coutdate",
      "nights",
      "roomno",
      "roomtype",
      "guest_name",
      "country",
      "source",
      "avg_rate",
      "est_room_total",
      "payments",
      "balance",
    ],
    columnAliases: {},
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: { field: "cindate", desc: true },
    chart: { type: "bar", xField: "source", yField: "est_room_total", aggregation: "sum" },
    kpis: [
      { id: "k1", label: "Reservations", field: "id", aggregation: "count", format: "number" },
      { id: "k2", label: "Total Room Nights", field: "nights", aggregation: "sum", format: "number" },
      { id: "k3", label: "Average Rate", field: "avg_rate", aggregation: "avg", format: "currency" },
      { id: "k4", label: "Outstanding Balance", field: "balance", aggregation: "sum", format: "currency" },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-charges-revenue",
    name: "Product & Service Revenue Audit",
    description: "Room charges, service charges, taxes, and POS transactions broken down by product and charge type.",
    category: "POS & Charges",
    dataset: "chargesdb",
    propertyIds: [],
    clientVisible: true,
    dateField: "chargedate",
    defaultDatePreset: "last_30_days",
    visibleColumns: [
      "id",
      "chargedate",
      "typeofcharge",
      "product",
      "tax",
      "whopays",
      "qty",
      "amount",
      "reservation_id",
      "staff_user",
    ],
    columnAliases: {},
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: "typeofcharge",
    sortBy: { field: "chargedate", desc: true },
    chart: { type: "pie", xField: "typeofcharge", yField: "amount", aggregation: "sum" },
    kpis: [
      { id: "k1", label: "Total Charges", field: "amount", aggregation: "sum", format: "currency" },
      { id: "k2", label: "Line Items", field: "id", aggregation: "count", format: "number" },
      { id: "k3", label: "Avg Line Amount", field: "amount", aggregation: "avg", format: "currency" },
      { id: "k4", label: "Unique Products", field: "product", aggregation: "distinct", format: "number" },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-product-catalog",
    name: "POS & Service Product Catalog",
    description: "Complete menu and service catalog across outlets with pricing, account codes, and tax rates.",
    category: "POS & Charges",
    dataset: "FullProductList",
    propertyIds: [],
    clientVisible: true,
    dateField: "modified_day",
    defaultDatePreset: "all",
    visibleColumns: [
      "product_id",
      "product_code",
      "product_name",
      "category_name",
      "pos_point_name",
      "account_code",
      "price_excluding_tax",
      "price_including_percentage_tax",
      "percentage_tax_rate",
      "product_enabled",
    ],
    columnAliases: {},
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: { field: "category_name", desc: false },
    chart: { type: "bar", xField: "category_name", yField: "product_id", aggregation: "count" },
    kpis: [
      { id: "k1", label: "Total Products", field: "product_id", aggregation: "count", format: "number" },
      { id: "k2", label: "Categories", field: "category_name", aggregation: "distinct", format: "number" },
      { id: "k3", label: "POS Outlets", field: "pos_point_name", aggregation: "distinct", format: "number" },
      { id: "k4", label: "Avg Price (Incl. Tax)", field: "price_including_percentage_tax", aggregation: "avg", format: "currency" },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl-shift-log",
    name: "Shift Activations & Staff Log",
    description: "Front desk and POS shift start/end activity and active shift tracking.",
    category: "Operations",
    dataset: "shift_activations",
    propertyIds: [],
    clientVisible: true,
    dateField: "started_day",
    defaultDatePreset: "last_30_days",
    visibleColumns: [
      "id",
      "shiftname",
      "active",
      "startedat",
      "staff_user",
      "lastmodifieddate",
      "lastmodifieduser",
    ],
    columnAliases: {},
    calculatedFields: [],
    filters: [],
    filterLogic: "AND",
    groupBy: null,
    sortBy: { field: "startedat", desc: true },
    chart: { type: "bar", xField: "shiftname", yField: "id", aggregation: "count" },
    kpis: [
      { id: "k1", label: "Total Shifts", field: "id", aggregation: "count", format: "number" },
      { id: "k2", label: "Unique Shift Types", field: "shiftname", aggregation: "distinct", format: "number" },
      { id: "k3", label: "Operators", field: "staff_user", aggregation: "distinct", format: "number" },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  ...buildInnGeniusCatalogTemplates(),
];

function buildInnGeniusCatalogTemplates(): ReportTemplate[] {
  const t = (
    cfg: Pick<
      ReportTemplate,
      | "id"
      | "name"
      | "description"
      | "category"
      | "dataset"
      | "dateField"
      | "defaultDatePreset"
      | "visibleColumns"
      | "chart"
      | "kpis"
    > &
      Partial<
        Pick<
          ReportTemplate,
          | "filters"
          | "filterLogic"
          | "groupBy"
          | "sortBy"
          | "quickFilterFields"
          | "columnAliases"
          | "calculatedFields"
        >
      >
  ): ReportTemplate => ({
    propertyIds: [],
    clientVisible: true,
    columnAliases: cfg.columnAliases ?? {},
    calculatedFields: cfg.calculatedFields ?? [],
    filters: cfg.filters ?? [],
    filterLogic: cfg.filterLogic ?? "AND",
    groupBy: cfg.groupBy ?? null,
    sortBy: cfg.sortBy ?? null,
    quickFilterFields: cfg.quickFilterFields,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    id: cfg.id,
    name: cfg.name,
    description: cfg.description,
    category: cfg.category,
    dataset: cfg.dataset,
    dateField: cfg.dateField,
    defaultDatePreset: cfg.defaultDatePreset,
    visibleColumns: cfg.visibleColumns,
    chart: cfg.chart,
    kpis: cfg.kpis,
  });

  return [
    // --- SALES & POS ---
    t({
      id: "tpl-ig-inventory-sales",
      name: "Inventory Sales Report",
      description:
        "Detailed sales for all products and services sold during a period, grouped by category with quantities, amounts, taxes, and outlets.",
      category: "Sales & POS",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "activity_date",
        "product_name",
        "category_name",
        "pos_point_name",
        "account_code",
        "qty",
        "charge_amount",
        "tax",
        "whopays",
        "guest_name",
        "roomno",
      ],
      filters: [
        { id: "f1", field: "entry_type", operator: "equals", value: "Charge" },
        {
          id: "f2",
          field: "charge_category",
          operator: "in",
          value: "POS / Folio Sales, Add-ons & Adjustments",
        },
      ],
      groupBy: "category_name",
      sortBy: { field: "charge_amount", desc: true },
      quickFilterFields: ["category_name", "pos_point_name", "account_code", "tax"],
      chart: { type: "bar", xField: "category_name", yField: "charge_amount", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Inventory Sales", field: "charge_amount", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Total Qty Sold", field: "qty", aggregation: "sum", format: "number" },
        { id: "k3", label: "Line Items", field: "entry_uid", aggregation: "count", format: "number" },
        { id: "k4", label: "Unique Products", field: "product_name", aggregation: "distinct", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-inventory-tx-detail",
      name: "Inventory Transaction Detail",
      description:
        "Itemized POS and product sales records including quantities, unit prices, taxes, guest/room transfer details, and outlet.",
      category: "Sales & POS",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "activity_timestamp",
        "product_name",
        "category_name",
        "pos_point_name",
        "qty",
        "price_excluding_tax",
        "charge_amount",
        "tax",
        "guest_name",
        "roomno",
        "staff_user",
      ],
      filters: [
        { id: "f1", field: "entry_type", operator: "equals", value: "Charge" },
        {
          id: "f2",
          field: "charge_category",
          operator: "in",
          value: "POS / Folio Sales, Add-ons & Adjustments",
        },
      ],
      sortBy: { field: "activity_timestamp", desc: true },
      quickFilterFields: ["pos_point_name", "category_name", "product_name", "staff_user"],
      chart: { type: "bar", xField: "pos_point_name", yField: "charge_amount", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Total Sales", field: "charge_amount", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Units Sold", field: "qty", aggregation: "sum", format: "number" },
        { id: "k3", label: "Transactions", field: "entry_uid", aggregation: "count", format: "number" },
        { id: "k4", label: "POS Outlets", field: "pos_point_name", aggregation: "distinct", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-inventory-list-view",
      name: "Inventory Report List View",
      description:
        "Flat list of product sales and folio transfers showing quantities, amounts, taxes, folio IDs, and staff.",
      category: "Sales & POS",
      dataset: "chargesdb",
      dateField: "chargedate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "id",
        "chargedate",
        "typeofcharge",
        "product",
        "qty",
        "amount",
        "tax",
        "whopays",
        "reservation_id",
        "folio_id",
        "staff_user",
      ],
      filters: [
        { id: "f1", field: "typeofcharge", operator: "in", value: "folios, addons" },
      ],
      sortBy: { field: "chargedate", desc: true },
      quickFilterFields: ["typeofcharge", "tax", "whopays", "staff_user"],
      chart: { type: "bar", xField: "product", yField: "amount", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Product Sales", field: "amount", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Total Qty", field: "qty", aggregation: "sum", format: "number" },
        { id: "k3", label: "Items", field: "id", aggregation: "count", format: "number" },
        { id: "k4", label: "Unique Products", field: "product", aggregation: "distinct", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-sales-report",
      name: "Sales Report (All Departments)",
      description:
        "All guest charges across room rates, POS services, add-ons, and taxes broken down by revenue department.",
      category: "Sales & POS",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "activity_date",
        "charge_category",
        "product_name",
        "category_name",
        "tax",
        "qty",
        "charge_amount",
        "guest_name",
        "roomno",
        "whopays",
        "staff_user",
      ],
      filters: [{ id: "f1", field: "entry_type", operator: "equals", value: "Charge" }],
      groupBy: "charge_category",
      sortBy: { field: "charge_amount", desc: true },
      quickFilterFields: ["charge_category", "category_name", "tax", "whopays"],
      chart: { type: "pie", xField: "charge_category", yField: "charge_amount", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Total Gross Sales", field: "charge_amount", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Charge Entries", field: "entry_uid", aggregation: "count", format: "number" },
        { id: "k3", label: "Avg Charge", field: "charge_amount", aggregation: "avg", format: "currency" },
        { id: "k4", label: "Departments", field: "charge_category", aggregation: "distinct", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-bill-addon-charges",
      name: "Bill Addon Charges",
      description:
        "Extra services and add-ons posted directly to guest bills such as transfers, room service, spa, or minibar.",
      category: "Sales & POS",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "activity_date",
        "reservation_id",
        "guest_name",
        "roomno",
        "product_name",
        "qty",
        "charge_amount",
        "tax",
        "whopays",
        "staff_user",
      ],
      filters: [
        { id: "f1", field: "entry_type", operator: "equals", value: "Charge" },
        { id: "f2", field: "charge_category", operator: "equals", value: "Add-ons & Adjustments" },
      ],
      sortBy: { field: "activity_date", desc: true },
      quickFilterFields: ["product_name", "whopays", "tax", "staff_user"],
      chart: { type: "bar", xField: "product_name", yField: "charge_amount", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Total Add-on Revenue", field: "charge_amount", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Addon Count", field: "entry_uid", aggregation: "count", format: "number" },
        { id: "k3", label: "Total Qty", field: "qty", aggregation: "sum", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-lodging-discounts",
      name: "Lodging Discounts & Adjustments",
      description:
        "Negative adjustment charges, rebates, and reservations carrying discount remarks in PMS notes.",
      category: "Sales & POS",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "activity_date",
        "entry_type",
        "reservation_id",
        "guest_name",
        "roomno",
        "product_name",
        "charge_amount",
        "net_cash_flow",
        "usernote",
        "description",
        "staff_user",
      ],
      filters: [{ id: "f1", field: "is_discount", operator: "equals", value: "true" }],
      sortBy: { field: "activity_date", desc: true },
      quickFilterFields: ["entry_type", "product_name", "staff_user"],
      chart: { type: "bar", xField: "product_name", yField: "charge_amount", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Adjustment Charges", field: "charge_amount", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Refund / Cash Adj.", field: "net_cash_flow", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Flagged Entries", field: "entry_uid", aggregation: "count", format: "number" },
      ],
    }),

    // --- CHANNELS & REVENUE ---
    t({
      id: "tpl-ig-revenue-by-source",
      name: "Revenue by Source",
      description:
        "Reservation revenue breakdown by booking channel including room charges, taxes, POS charges, net paid, and balances.",
      category: "Channels & Revenue",
      dataset: "combined_reservations",
      dateField: "cindate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "id",
        "source",
        "guest_name",
        "cindate",
        "nights",
        "room_charges",
        "tax_charges",
        "other_charges",
        "total_charges",
        "net_paid",
        "balance",
      ],
      groupBy: "source",
      sortBy: { field: "total_charges", desc: true },
      quickFilterFields: ["source", "roomtype", "balance_status"],
      chart: { type: "bar", xField: "source", yField: "total_charges", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Total Charges", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Room Charges", field: "room_charges", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Net Collected", field: "net_paid", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Bookings", field: "id", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-lodging-sales-channel",
      name: "Lodging Sales Channel Report",
      description:
        "Channel production across OTAs and direct bookings (tip: add a commission formula column in Customize > Formulas).",
      category: "Channels & Revenue",
      dataset: "combined_reservations",
      dateField: "cindate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "source",
        "id",
        "guest_name",
        "roomtype",
        "nights",
        "avg_rate",
        "room_charges",
        "tax_charges",
        "total_charges",
        "net_paid",
        "balance",
      ],
      groupBy: "source",
      sortBy: { field: "room_charges", desc: true },
      quickFilterFields: ["source", "roomtype", "state_label"],
      chart: { type: "bar", xField: "source", yField: "room_charges", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Room Revenue", field: "room_charges", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Room Nights", field: "nights", aggregation: "sum", format: "number" },
        { id: "k3", label: "Avg ADR", field: "avg_rate", aggregation: "avg", format: "currency" },
        { id: "k4", label: "Sales Channels", field: "source", aggregation: "distinct", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-inbound-marketing",
      name: "Inbound Marketing",
      description:
        "Guest origin countries, marketing channels, room assignments, and revenue generated per reservation.",
      category: "Channels & Revenue",
      dataset: "combined_reservations",
      dateField: "cindate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "id",
        "source",
        "country",
        "guest_name",
        "roomtype",
        "roomno",
        "nights",
        "total_guests",
        "total_charges",
        "net_paid",
      ],
      groupBy: "source",
      sortBy: { field: "total_charges", desc: true },
      quickFilterFields: ["source", "country", "roomtype"],
      chart: { type: "pie", xField: "source", yField: "id", aggregation: "count" },
      kpis: [
        { id: "k1", label: "Total Revenue", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Total Guests", field: "total_guests", aggregation: "sum", format: "number" },
        { id: "k3", label: "Source Channels", field: "source", aggregation: "distinct", format: "number" },
        { id: "k4", label: "Countries", field: "country", aggregation: "distinct", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-country-overnights",
      name: "Guests Overnights by Country of Origin",
      description:
        "Overnight stays, guest headcount, and revenue grouped by guest nationality/country.",
      category: "Channels & Revenue",
      dataset: "combined_reservations",
      dateField: "cindate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "country",
        "id",
        "guest_name",
        "nights",
        "total_guests",
        "roomtype",
        "room_charges",
        "total_charges",
        "net_paid",
      ],
      groupBy: "country",
      sortBy: { field: "nights", desc: true },
      quickFilterFields: ["country", "source", "roomtype"],
      chart: { type: "bar", xField: "country", yField: "nights", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Total Room Nights", field: "nights", aggregation: "sum", format: "number" },
        { id: "k2", label: "Total Guests", field: "total_guests", aggregation: "sum", format: "number" },
        { id: "k3", label: "Countries", field: "country", aggregation: "distinct", format: "number" },
        { id: "k4", label: "Total Charges", field: "total_charges", aggregation: "sum", format: "currency" },
      ],
    }),

    // --- FRONT DESK & OCCUPANCY ---
    t({
      id: "tpl-ig-noshow-cancellations",
      name: "No Show and Cancellations",
      description:
        "Cancelled, blocked, and no-show bookings (state codes 3, 4, 5) with room revenue, deposits paid, and remarks.",
      category: "Front Desk & Occupancy",
      dataset: "combined_reservations",
      dateField: "cindate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "id",
        "state_label",
        "guest_name",
        "cindate",
        "coutdate",
        "nights",
        "roomno",
        "roomtype",
        "source",
        "est_room_total",
        "total_charges",
        "net_paid",
        "balance",
        "usernote",
      ],
      filters: [{ id: "f1", field: "state", operator: "in", value: "3, 4, 5" }],
      sortBy: { field: "cindate", desc: true },
      quickFilterFields: ["state_label", "source", "roomtype"],
      chart: { type: "bar", xField: "source", yField: "est_room_total", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Cancel / No-Show", field: "id", aggregation: "count", format: "number" },
        { id: "k2", label: "Lost Room Nights", field: "nights", aggregation: "sum", format: "number" },
        { id: "k3", label: "Est. Room Value", field: "est_room_total", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Payments Kept", field: "net_paid", aggregation: "sum", format: "currency" },
      ],
    }),
    t({
      id: "tpl-ig-completed-stay",
      name: "Completed Stay Report",
      description:
        "Finalized/checked-out stays filtered by Check-out date with stay summary, charges, and settlement.",
      category: "Front Desk & Occupancy",
      dataset: "combined_reservations",
      dateField: "coutdate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "id",
        "state_label",
        "guest_name",
        "roomno",
        "roomtype",
        "cindate",
        "coutdate",
        "nights",
        "source",
        "total_charges",
        "net_paid",
        "balance",
      ],
      filters: [{ id: "f1", field: "state", operator: "equals", value: "2" }],
      sortBy: { field: "coutdate", desc: true },
      quickFilterFields: ["roomtype", "source", "balance_status"],
      chart: { type: "bar", xField: "coutdate", yField: "total_charges", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Completed Stays", field: "id", aggregation: "count", format: "number" },
        { id: "k2", label: "Total Nights", field: "nights", aggregation: "sum", format: "number" },
        { id: "k3", label: "Total Charges", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Net Paid", field: "net_paid", aggregation: "sum", format: "currency" },
      ],
    }),
    t({
      id: "tpl-ig-date-res-status",
      name: "Date Based Reservation Status",
      description:
        "Operational snapshot of arriving, staying, checked-out, and pending guests with room numbers, balances, and payment methods.",
      category: "Front Desk & Occupancy",
      dataset: "combined_reservations",
      dateField: "cindate",
      defaultDatePreset: "today",
      visibleColumns: [
        "id",
        "state_label",
        "guest_name",
        "roomno",
        "roomtype",
        "cindate",
        "coutdate",
        "nights",
        "total_guests",
        "source",
        "total_charges",
        "balance",
        "payment_methods",
        "usernote",
      ],
      groupBy: "state_label",
      sortBy: { field: "cindate", desc: true },
      quickFilterFields: ["state_label", "roomtype", "source", "balance_status"],
      chart: { type: "bar", xField: "state_label", yField: "id", aggregation: "count" },
      kpis: [
        { id: "k1", label: "Reservations", field: "id", aggregation: "count", format: "number" },
        { id: "k2", label: "Total Guests", field: "total_guests", aggregation: "sum", format: "number" },
        { id: "k3", label: "Total Charges", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Open Balance", field: "balance", aggregation: "sum", format: "currency" },
      ],
    }),
    t({
      id: "tpl-ig-forecast",
      name: "Forecast (Occupancy & Expected Revenue)",
      description:
        "Daily occupancy and booked revenue forecast from live reservations (arrivals, departures, stayovers, guests, and expected room revenue).",
      category: "Front Desk & Occupancy",
      dataset: "combined_daily",
      dateField: "date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "date",
        "occupied_rooms",
        "arrivals",
        "departures",
        "stayovers",
        "total_guests",
        "expected_room_revenue",
        "room_revenue",
        "adr_estimate",
        "total_charges",
      ],
      sortBy: { field: "date", desc: false },
      chart: { type: "line", xField: "date", yField: "occupied_rooms", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Room Nights", field: "occupied_rooms", aggregation: "sum", format: "number" },
        { id: "k2", label: "Expected Room Rev", field: "expected_room_revenue", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Avg Est. ADR", field: "adr_estimate", aggregation: "avg", format: "currency" },
        { id: "k4", label: "Total Arrivals", field: "arrivals", aggregation: "sum", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-house-count",
      name: "House Count",
      description:
        "Daily room occupancy and guest movement breakdown showing arrivals, departures, stayovers, adults, children, and blocked rooms.",
      category: "Front Desk & Occupancy",
      dataset: "combined_daily",
      dateField: "date",
      defaultDatePreset: "last_7_days",
      visibleColumns: [
        "date",
        "occupied_rooms",
        "arrivals",
        "departures",
        "stayovers",
        "adults",
        "children",
        "total_guests",
        "blocked_rooms",
        "cancellations_noshows",
      ],
      sortBy: { field: "date", desc: true },
      chart: { type: "bar", xField: "date", yField: "total_guests", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Occupied Room Nights", field: "occupied_rooms", aggregation: "sum", format: "number" },
        { id: "k2", label: "Total Arrivals", field: "arrivals", aggregation: "sum", format: "number" },
        { id: "k3", label: "Total Departures", field: "departures", aggregation: "sum", format: "number" },
        { id: "k4", label: "Total Guest Nights", field: "total_guests", aggregation: "sum", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-net-sales",
      name: "Net Sales =BETA=",
      description:
        "Daily booking performance, room nights, cancellations/no-shows, posted revenue, and net cash flow trends.",
      category: "Front Desk & Occupancy",
      dataset: "combined_daily",
      dateField: "date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "date",
        "new_reservations",
        "cancellations_noshows",
        "occupied_rooms",
        "room_revenue",
        "pos_service_revenue",
        "tax_revenue",
        "addons_adjustments",
        "total_charges",
        "net_cash_flow",
      ],
      sortBy: { field: "date", desc: true },
      chart: { type: "area", xField: "date", yField: "total_charges", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Bookings Created", field: "new_reservations", aggregation: "sum", format: "number" },
        { id: "k2", label: "Room Nights", field: "occupied_rooms", aggregation: "sum", format: "number" },
        { id: "k3", label: "Total Charges", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Cancel / No-Show", field: "cancellations_noshows", aggregation: "sum", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-tape-chart",
      name: "Tape Chart (Room Schedule View)",
      description:
        "Room occupancy schedule grouped by room number showing dates, guest names, room types, and booking status.",
      category: "Front Desk & Occupancy",
      dataset: "reservationdetaileddb",
      dateField: "cindate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "roomno",
        "roomtype",
        "guest_name",
        "state_label",
        "cindate",
        "coutdate",
        "nights",
        "avg_rate",
        "balance",
        "roomassigned",
        "usernote",
      ],
      groupBy: "roomno",
      sortBy: { field: "cindate", desc: true },
      quickFilterFields: ["roomtype", "state_label", "roomno"],
      chart: { type: "bar", xField: "roomtype", yField: "nights", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Rooms Booked", field: "roomno", aggregation: "distinct", format: "number" },
        { id: "k2", label: "Reservations", field: "id", aggregation: "count", format: "number" },
        { id: "k3", label: "Total Nights", field: "nights", aggregation: "sum", format: "number" },
      ],
    }),

    // --- GUEST & HOUSEKEEPING ---
    t({
      id: "tpl-ig-rent-roll",
      name: "Rent Roll Report",
      description:
        "Daily room charges and room taxes organized by room number with guest names and stay dates.",
      category: "Guest & Housekeeping",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "roomno",
        "roomtype",
        "guest_name",
        "cindate",
        "coutdate",
        "activity_date",
        "product_name",
        "tax",
        "charge_amount",
        "res_balance",
      ],
      filters: [
        { id: "f1", field: "entry_type", operator: "equals", value: "Charge" },
        {
          id: "f2",
          field: "charge_category",
          operator: "in",
          value: "Room Revenue, Tax & Service",
        },
      ],
      groupBy: "roomno",
      sortBy: { field: "activity_date", desc: true },
      quickFilterFields: ["roomtype", "roomno", "charge_category"],
      chart: { type: "bar", xField: "roomtype", yField: "charge_amount", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Room & Tax Total", field: "charge_amount", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Active Rooms", field: "roomno", aggregation: "distinct", format: "number" },
        { id: "k3", label: "Postings", field: "entry_uid", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-guest-balance",
      name: "Guest Balance Report",
      description:
        "Guest financial accounts showing total charges, payments collected, and open balances sorted by highest balance due.",
      category: "Guest & Housekeeping",
      dataset: "combined_reservations",
      dateField: "cindate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "id",
        "guest_name",
        "roomno",
        "state_label",
        "cindate",
        "coutdate",
        "total_charges",
        "net_paid",
        "balance",
        "balance_status",
        "phone",
        "email",
      ],
      sortBy: { field: "balance", desc: true },
      quickFilterFields: ["balance_status", "state_label", "source"],
      chart: { type: "bar", xField: "balance_status", yField: "balance", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Outstanding Balance", field: "balance", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Total Charges", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Net Paid", field: "net_paid", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Accounts", field: "id", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-housekeeping",
      name: "Housekeeping & Room Blocks Overview",
      description:
        "Room occupancy, checked-in guests, departures, and repair/blocked rooms from reservations (note: clean/dirty cleaning flags are not exposed by InnGenius DB API).",
      category: "Guest & Housekeeping",
      dataset: "combined_reservations",
      dateField: "cindate",
      defaultDatePreset: "today",
      visibleColumns: [
        "roomno",
        "roomtype",
        "state_label",
        "guest_name",
        "cindate",
        "coutdate",
        "nights",
        "total_guests",
        "roomassigned",
        "usernote",
      ],
      sortBy: { field: "roomno", desc: false },
      quickFilterFields: ["state_label", "roomtype"],
      chart: { type: "bar", xField: "state_label", yField: "id", aggregation: "count" },
      kpis: [
        { id: "k1", label: "Rooms Listed", field: "roomno", aggregation: "distinct", format: "number" },
        { id: "k2", label: "Guests In Rooms", field: "total_guests", aggregation: "sum", format: "number" },
        { id: "k3", label: "Entries", field: "id", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-housekeeping-service",
      name: "Housekeeping Service Report (Turnover)",
      description:
        "In-house stayovers and check-out rooms (states 1 & 2) with room numbers, guest counts, and special notes.",
      category: "Guest & Housekeeping",
      dataset: "combined_reservations",
      dateField: "coutdate",
      defaultDatePreset: "today",
      visibleColumns: [
        "roomno",
        "roomtype",
        "state_label",
        "guest_name",
        "cindate",
        "coutdate",
        "nights",
        "nadult",
        "nchild",
        "usernote",
      ],
      filters: [{ id: "f1", field: "state", operator: "in", value: "1, 2" }],
      sortBy: { field: "roomno", desc: false },
      quickFilterFields: ["state_label", "roomtype"],
      chart: { type: "bar", xField: "roomtype", yField: "id", aggregation: "count" },
      kpis: [
        { id: "k1", label: "Service Rooms", field: "id", aggregation: "count", format: "number" },
        { id: "k2", label: "Total Guests", field: "total_guests", aggregation: "sum", format: "number" },
        { id: "k3", label: "Room Types", field: "roomtype", aggregation: "distinct", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-guest-contact",
      name: "Guest Contact Report",
      description:
        "Guest directory with full names, phone numbers, email addresses, countries, birthdays, and stay dates for CRM follow-up.",
      category: "Guest & Housekeeping",
      dataset: "reservationdetaileddb",
      dateField: "cindate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "id",
        "guest_name",
        "phone",
        "email",
        "country",
        "gender",
        "dateofbirth",
        "roomno",
        "cindate",
        "coutdate",
        "source",
      ],
      sortBy: { field: "cindate", desc: true },
      quickFilterFields: ["country", "source", "gender"],
      chart: { type: "bar", xField: "country", yField: "id", aggregation: "count" },
      kpis: [
        { id: "k1", label: "Guest Records", field: "id", aggregation: "count", format: "number" },
        { id: "k2", label: "Unique Phones", field: "phone", aggregation: "distinct", format: "number" },
        { id: "k3", label: "Unique Emails", field: "email", aggregation: "distinct", format: "number" },
        { id: "k4", label: "Countries", field: "country", aggregation: "distinct", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-guest-wifi",
      name: "Guest List For Wifi",
      description:
        "Currently checked-in guests (state 1) with room numbers, names, phone/email, and stay dates for WiFi portal registration.",
      category: "Guest & Housekeeping",
      dataset: "reservationdetaileddb",
      dateField: "cindate",
      defaultDatePreset: "last_7_days",
      visibleColumns: [
        "roomno",
        "guest_name",
        "cindate",
        "coutdate",
        "phone",
        "email",
        "dateofbirth",
        "country",
        "state_label",
      ],
      filters: [{ id: "f1", field: "state", operator: "equals", value: "1" }],
      sortBy: { field: "roomno", desc: false },
      quickFilterFields: ["roomtype", "country"],
      chart: { type: "bar", xField: "roomtype", yField: "id", aggregation: "count" },
      kpis: [
        { id: "k1", label: "Checked-In Stays", field: "id", aggregation: "count", format: "number" },
        { id: "k2", label: "Active Rooms", field: "roomno", aggregation: "distinct", format: "number" },
        { id: "k3", label: "Total Guests", field: "total_guests", aggregation: "sum", format: "number" },
      ],
    }),

    // --- CASHIER & CARDS ---
    t({
      id: "tpl-ig-cashier-report",
      name: "Cashier Report",
      description:
        "All payments received organized by payment method to reconcile shift cash drawers and bank settlements.",
      category: "Cashier & Cards",
      dataset: "paymentsdb",
      dateField: "date_day",
      defaultDatePreset: "today",
      visibleColumns: [
        "date",
        "paytype",
        "paymenttype",
        "guestname",
        "room",
        "collect",
        "deposit",
        "withdraw",
        "net_amount",
        "shift_id",
        "staff_user",
      ],
      groupBy: "paytype",
      sortBy: { field: "date", desc: true },
      quickFilterFields: ["paytype", "paymenttype", "staff_user"],
      chart: { type: "bar", xField: "paytype", yField: "net_amount", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Collected", field: "collect", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Deposits", field: "deposit", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Withdrawals", field: "withdraw", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Net Drawer", field: "net_amount", aggregation: "sum", format: "currency" },
      ],
    }),
    t({
      id: "tpl-ig-cashier-detail",
      name: "Cashier Report Detail",
      description:
        "Detailed payment transactions grouped by payment method showing guest, room, shift, clerk, and notes.",
      category: "Cashier & Cards",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "last_7_days",
      visibleColumns: [
        "activity_timestamp",
        "shiftname",
        "paytype",
        "paymenttype",
        "guest_name",
        "roomno",
        "collect",
        "deposit",
        "withdraw",
        "net_cash_flow",
        "staff_user",
        "description",
      ],
      filters: [{ id: "f1", field: "entry_type", operator: "equals", value: "Payment" }],
      groupBy: "paytype",
      sortBy: { field: "activity_timestamp", desc: true },
      quickFilterFields: ["paytype", "shiftname", "staff_user", "paymenttype"],
      chart: { type: "bar", xField: "paytype", yField: "net_cash_flow", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Net Cash Flow", field: "net_cash_flow", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Collected", field: "collect", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Transactions", field: "entry_uid", aggregation: "count", format: "number" },
        { id: "k4", label: "Operators", field: "staff_user", aggregation: "distinct", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-cashier-by-type",
      name: "Cashier Report Revenue by Type",
      description:
        "Collections summary grouped by payment method (Cash, ABA, Credit Card, Direct Bill) and payment category.",
      category: "Cashier & Cards",
      dataset: "paymentsdb",
      dateField: "date_day",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "date_day",
        "paytype",
        "paymenttype",
        "collect",
        "deposit",
        "withdraw",
        "net_amount",
        "staff_user",
      ],
      groupBy: "paytype",
      sortBy: { field: "date_day", desc: true },
      quickFilterFields: ["paytype", "paymenttype", "staff_user"],
      chart: { type: "pie", xField: "paytype", yField: "net_amount", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Total Collected", field: "collect", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Net Revenue", field: "net_amount", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Payment Methods", field: "paytype", aggregation: "distinct", format: "number" },
        { id: "k4", label: "Transactions", field: "id", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-monthly-cc",
      name: "Monthly Credit Card Report",
      description:
        "Monthly credit card transactions and totals grouped by card type/method with shift and guest references.",
      category: "Cashier & Cards",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "this_month",
      visibleColumns: [
        "activity_date",
        "shiftname",
        "paytype",
        "creditcard",
        "paymenttype",
        "guest_name",
        "roomno",
        "collect",
        "deposit",
        "net_cash_flow",
        "staff_user",
      ],
      filters: [
        { id: "f1", field: "entry_type", operator: "equals", value: "Payment" },
        { id: "f2", field: "is_credit_card", operator: "equals", value: "true" },
      ],
      groupBy: "creditcard",
      sortBy: { field: "activity_date", desc: true },
      quickFilterFields: ["creditcard", "paytype", "shiftname"],
      chart: { type: "bar", xField: "activity_date", yField: "net_cash_flow", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Card Net Total", field: "net_cash_flow", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Card Collections", field: "collect", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Card Transactions", field: "entry_uid", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-daily-cc",
      name: "Daily Credit Card Collection Report",
      description:
        "Daily credit card payments collected across rooms, parties, and POS transactions grouped by work shift.",
      category: "Cashier & Cards",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "today",
      visibleColumns: [
        "activity_timestamp",
        "shiftname",
        "paytype",
        "creditcard",
        "paymenttype",
        "guest_name",
        "roomno",
        "collect",
        "net_cash_flow",
        "staff_user",
      ],
      filters: [
        { id: "f1", field: "entry_type", operator: "equals", value: "Payment" },
        { id: "f2", field: "is_credit_card", operator: "equals", value: "true" },
      ],
      groupBy: "shiftname",
      sortBy: { field: "activity_timestamp", desc: true },
      quickFilterFields: ["shiftname", "creditcard", "paymenttype"],
      chart: { type: "bar", xField: "shiftname", yField: "net_cash_flow", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Daily Card Total", field: "net_cash_flow", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Card Receipts", field: "entry_uid", aggregation: "count", format: "number" },
      ],
    }),

    // --- ACCOUNTING & AUDIT ---
    t({
      id: "tpl-ig-night-audit",
      name: "Night Audit",
      description:
        "Daily operational and financial audit summarizing guest movements, room/POS/tax revenue, and payment collections.",
      category: "Accounting & Audit",
      dataset: "combined_daily",
      dateField: "date",
      defaultDatePreset: "today",
      visibleColumns: [
        "date",
        "arrivals",
        "departures",
        "stayovers",
        "occupied_rooms",
        "total_guests",
        "room_revenue",
        "pos_service_revenue",
        "tax_revenue",
        "total_charges",
        "cash_collected",
        "card_collected",
        "other_collected",
        "net_cash_flow",
      ],
      sortBy: { field: "date", desc: true },
      chart: { type: "bar", xField: "date", yField: "total_charges", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Room Revenue", field: "room_revenue", aggregation: "sum", format: "currency" },
        { id: "k2", label: "POS Revenue", field: "pos_service_revenue", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Total Charges", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Net Cash Flow", field: "net_cash_flow", aggregation: "sum", format: "currency" },
      ],
    }),
    t({
      id: "tpl-ig-night-audit-archive",
      name: "Night Audit Archive",
      description:
        "Historical daily financial summary of room revenue, services, taxes, adjustments, deposits, and payment settlements.",
      category: "Accounting & Audit",
      dataset: "combined_daily",
      dateField: "date",
      defaultDatePreset: "last_7_days",
      visibleColumns: [
        "date",
        "room_revenue",
        "pos_service_revenue",
        "tax_revenue",
        "addons_adjustments",
        "total_charges",
        "cash_collected",
        "card_collected",
        "other_collected",
        "deposits_collected",
        "withdrawals",
        "net_cash_flow",
      ],
      sortBy: { field: "date", desc: true },
      chart: { type: "bar", xField: "date", yField: "net_cash_flow", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Total Charges", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Tax & Service", field: "tax_revenue", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Net Cash Flow", field: "net_cash_flow", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Audit Days", field: "date", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-managers-report",
      name: "Managers Report",
      description:
        "Executive hotel performance report combining room occupancy, estimated ADR, departmental revenue, and payment collections.",
      category: "Accounting & Audit",
      dataset: "combined_daily",
      dateField: "date",
      defaultDatePreset: "this_month",
      visibleColumns: [
        "date",
        "occupied_rooms",
        "arrivals",
        "departures",
        "total_guests",
        "adr_estimate",
        "room_revenue",
        "pos_service_revenue",
        "tax_revenue",
        "total_charges",
        "net_cash_flow",
      ],
      sortBy: { field: "date", desc: true },
      chart: { type: "area", xField: "date", yField: "room_revenue", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Total Revenue", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Avg Est. ADR", field: "adr_estimate", aggregation: "avg", format: "currency" },
        { id: "k3", label: "Room Nights", field: "occupied_rooms", aggregation: "sum", format: "number" },
        { id: "k4", label: "Net Collected", field: "net_cash_flow", aggregation: "sum", format: "currency" },
      ],
    }),
    t({
      id: "tpl-ig-trial-balance",
      name: "Trial Balance",
      description:
        "Daily financial trial balance comparing posted Room, POS, Tax, and Add-on charges against Cash/Card/Bank receipts and variance.",
      category: "Accounting & Audit",
      dataset: "combined_daily",
      dateField: "date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "date",
        "room_revenue",
        "pos_service_revenue",
        "tax_revenue",
        "addons_adjustments",
        "total_charges",
        "total_collected",
        "deposits_collected",
        "withdrawals",
        "net_cash_flow",
        "charges_vs_cash_variance",
      ],
      sortBy: { field: "date", desc: true },
      chart: { type: "bar", xField: "date", yField: "total_charges", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Total Charges (Dr)", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Net Payments (Cr)", field: "net_cash_flow", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Tax Collected", field: "tax_revenue", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Charges - Cash Diff", field: "charges_vs_cash_variance", aggregation: "sum", format: "currency" },
      ],
    }),
    t({
      id: "tpl-ig-invoice-details",
      name: "Invoice Details Report",
      description:
        "Complete itemized charges and payments linked across reservations, parties, and POS folios for guest billing reconciliation.",
      category: "Accounting & Audit",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "activity_date",
        "entry_type",
        "reservation_id",
        "party_id",
        "folio_id",
        "guest_name",
        "roomno",
        "whopays",
        "product_name",
        "tax",
        "charge_amount",
        "collect",
        "deposit",
        "res_balance",
        "staff_user",
      ],
      sortBy: { field: "activity_date", desc: true },
      quickFilterFields: ["entry_type", "whopays", "charge_category", "paytype"],
      chart: { type: "bar", xField: "charge_category", yField: "charge_amount", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Total Billed", field: "charge_amount", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Total Collected", field: "collect", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Deposits", field: "deposit", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Line Items", field: "entry_uid", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-accounting-journal",
      name: "Accounting Journal",
      description:
        "Chronological audit trail of every financial charge, collection, deposit, refund, account code, and shift movement.",
      category: "Accounting & Audit",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "last_7_days",
      visibleColumns: [
        "activity_timestamp",
        "entry_uid",
        "entry_type",
        "shiftname",
        "reservation_id",
        "party_id",
        "folio_id",
        "guest_name",
        "roomno",
        "account_code",
        "product_name",
        "paymenttype",
        "paytype",
        "charge_amount",
        "collect",
        "deposit",
        "withdraw",
        "net_cash_flow",
        "staff_user",
      ],
      sortBy: { field: "activity_timestamp", desc: true },
      quickFilterFields: ["entry_type", "shiftname", "account_code", "staff_user"],
      chart: { type: "bar", xField: "activity_date", yField: "net_cash_flow", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Journal Charges", field: "charge_amount", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Net Cash Flow", field: "net_cash_flow", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Audit Entries", field: "entry_uid", aggregation: "count", format: "number" },
      ],
    }),

    // --- CITY LEDGER & BALANCES ---
    t({
      id: "tpl-ig-closeout-balance",
      name: "Close Out with Balance",
      description:
        "Reservations with unpaid balances (defaulting to checked-out / closed stays, filterable by state code) for collections follow-up.",
      category: "City Ledger & Balances",
      dataset: "combined_reservations",
      dateField: "coutdate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "id",
        "state_label",
        "guest_name",
        "roomno",
        "cindate",
        "coutdate",
        "party",
        "total_charges",
        "net_paid",
        "balance",
        "phone",
        "email",
      ],
      filters: [{ id: "f1", field: "has_balance", operator: "equals", value: "true" }],
      sortBy: { field: "balance", desc: true },
      quickFilterFields: ["state_label", "party", "source"],
      chart: { type: "bar", xField: "state_label", yField: "balance", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Unpaid Balance", field: "balance", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Open Accounts", field: "id", aggregation: "count", format: "number" },
        { id: "k3", label: "Total Billed", field: "total_charges", aggregation: "sum", format: "currency" },
      ],
    }),
    t({
      id: "tpl-ig-deposits-report",
      name: "Deposits Report",
      description:
        "Guest reservations showing advance deposits, payments collected, total charges, and remaining balances.",
      category: "City Ledger & Balances",
      dataset: "combined_reservations",
      dateField: "cindate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "id",
        "guest_name",
        "state_label",
        "cindate",
        "coutdate",
        "roomno",
        "total_deposits",
        "total_collected",
        "net_paid",
        "total_charges",
        "balance",
        "payment_methods",
      ],
      filters: [{ id: "f1", field: "has_deposit", operator: "equals", value: "true" }],
      sortBy: { field: "total_deposits", desc: true },
      quickFilterFields: ["state_label", "balance_status", "source"],
      chart: { type: "bar", xField: "source", yField: "net_paid", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Total Deposits", field: "total_deposits", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Net Paid", field: "net_paid", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Remaining Balance", field: "balance", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Paid Reservations", field: "id", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-deposit-new",
      name: "Deposit Report (New)",
      description:
        "All deposit transactions including receipts, returns, and deposits converted to final payments.",
      category: "City Ledger & Balances",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "activity_date",
        "activity_timestamp",
        "shiftname",
        "guest_name",
        "roomno",
        "paymenttype",
        "paytype",
        "deposit",
        "collect",
        "withdraw",
        "net_cash_flow",
        "description",
        "staff_user",
      ],
      filters: [
        { id: "f1", field: "entry_type", operator: "equals", value: "Payment" },
        { id: "f2", field: "is_deposit_tx", operator: "equals", value: "true" },
      ],
      sortBy: { field: "activity_timestamp", desc: true },
      quickFilterFields: ["paytype", "shiftname", "staff_user"],
      chart: { type: "bar", xField: "paytype", yField: "deposit", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Deposits Held", field: "deposit", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Net Deposit Cash", field: "net_cash_flow", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Deposit Txs", field: "entry_uid", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-payment-report",
      name: "Payment Report",
      description:
        "Reservation and group payment status showing deposits, collections, total charges, and Paid vs Balance Due state.",
      category: "City Ledger & Balances",
      dataset: "combined_reservations",
      dateField: "cindate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "id",
        "guest_name",
        "party",
        "state_label",
        "cindate",
        "coutdate",
        "total_deposits",
        "total_collected",
        "net_paid",
        "total_charges",
        "balance",
        "balance_status",
        "payment_methods",
      ],
      groupBy: "balance_status",
      sortBy: { field: "cindate", desc: true },
      quickFilterFields: ["balance_status", "party", "state_label"],
      chart: { type: "pie", xField: "balance_status", yField: "total_charges", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "Net Paid", field: "net_paid", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Total Charges", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Balance Due", field: "balance", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Accounts", field: "id", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-city-ledger",
      name: "City Ledger",
      description:
        "Corporate, agency, and party accounts (party = true) tracking charges billed, payments settled, and open receivables.",
      category: "City Ledger & Balances",
      dataset: "combined_reservations",
      dateField: "cindate",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "id",
        "guest_name",
        "source",
        "state_label",
        "cindate",
        "coutdate",
        "room_charges",
        "tax_charges",
        "other_charges",
        "total_charges",
        "net_paid",
        "balance",
        "balance_status",
      ],
      filters: [{ id: "f1", field: "party", operator: "equals", value: "true" }],
      groupBy: "source",
      sortBy: { field: "balance", desc: true },
      quickFilterFields: ["source", "balance_status", "state_label"],
      chart: { type: "bar", xField: "source", yField: "balance", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "City Ledger Charges", field: "total_charges", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Payments Settled", field: "net_paid", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Open AR Balance", field: "balance", aggregation: "sum", format: "currency" },
        { id: "k4", label: "Party Accounts", field: "id", aggregation: "count", format: "number" },
      ],
    }),
    t({
      id: "tpl-ig-city-ledger-detail",
      name: "City Ledger Detailed",
      description:
        "Itemized charges, Direct Bill receipts, and Party Payments linked to corporate and group accounts.",
      category: "City Ledger & Balances",
      dataset: "combined_ledger",
      dateField: "activity_date",
      defaultDatePreset: "last_30_days",
      visibleColumns: [
        "activity_date",
        "entry_type",
        "party_id",
        "reservation_id",
        "guest_name",
        "source",
        "whopays",
        "paytype",
        "product_name",
        "charge_amount",
        "collect",
        "net_cash_flow",
        "res_balance",
        "description",
      ],
      filters: [
        { id: "f1", field: "account_scope", operator: "equals", value: "City Ledger / Party" },
      ],
      sortBy: { field: "activity_date", desc: true },
      quickFilterFields: ["entry_type", "source", "paytype"],
      chart: { type: "bar", xField: "source", yField: "charge_amount", aggregation: "sum" },
      kpis: [
        { id: "k1", label: "City Ledger Charges", field: "charge_amount", aggregation: "sum", format: "currency" },
        { id: "k2", label: "Party / Direct Paid", field: "net_cash_flow", aggregation: "sum", format: "currency" },
        { id: "k3", label: "Transactions", field: "entry_uid", aggregation: "count", format: "number" },
      ],
    }),
  ];
}
