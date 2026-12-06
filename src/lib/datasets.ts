import { diffDaysYmd, extractYmd } from "@/lib/dates";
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
};

export function isCombinedDataset(key: DatasetKey): key is CombinedDatasetKey {
  return (
    key === "combined_ledger" ||
    key === "combined_reservations" ||
    key === "combined_shifts"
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
      { key: "state", label: "State Code", type: "number", defaultVisible: false, filterable: true, groupable: true },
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
    key === "description"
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
    key === "total_charges"
  ) {
    return "Charges";
  }
  if (
    key.startsWith("res_") ||
    key.startsWith("room") ||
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
    key === "balance" ||
    key === "state" ||
    key === "party" ||
    key === "party_id" ||
    key === "usernote"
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
        return withExtraRawFields(d, {
          id: num(d.id),
          date: dateStr,
          date_day: extractYmd(dateStr) ?? "",
          paymenttype: str(d.paymenttype),
          paytype: str(d.paytype) || "Unspecified",
          creditcard: str(d.creditcard),
          guestname: str(d.guestname),
          room: str(d.room) || "-",
          collect,
          deposit,
          withdraw,
          added,
          net_amount: Number((collect + deposit - withdraw).toFixed(2)),
          source: str(d.source),
          description: str(d.description),
          staff_user: staffName(d.usercreated),
          usercreated: str(d.usercreated),
          shift_id: num(d.shift_id),
          paytype_id: num(d.paytype_id),
          creditcard_id:
            d.creditcard_id === null || d.creditcard_id === undefined
              ? null
              : num(d.creditcard_id),
          reservation_id: num(d.reservation_id),
          party_id: num(d.party_id),
          folio_id: num(d.folio_id),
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
          balance: Number(num(d.balance).toFixed(2)),
          state: num(d.state),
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
        return withExtraRawFields(d, {
          id: num(d.id),
          chargedate,
          typeofcharge: str(d.typeofcharge) || "charge",
          product: str(d.product) || "Unspecified",
          tax: str(d.tax) || "None",
          whopays: str(d.whopays) || "guest",
          qty: Number(num(d.qty).toFixed(2)),
          amount: Number(num(d.amount).toFixed(4)),
          cindate: extractYmd(str(d.cindate)) ?? str(d.cindate),
          coutdate: extractYmd(str(d.coutdate)) ?? str(d.coutdate),
          staff_user: staffName(d.usercreated),
          usercreated: str(d.usercreated),
          reservation_id: num(d.reservation_id),
          folio_id: num(d.folio_id),
          folioitem_id: num(d.folioitem_id),
          reservationaddon_id: num(d.reservationaddon_id),
          reservationdailyrate_id: num(d.reservationdailyrate_id),
          party_id: num(d.party_id),
          created_day: extractYmd(str(d.datecreated)) ?? "",
          datecreated: str(d.datecreated),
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

  const prodByName = new Map<string, NormalizedRow>();
  for (const p of input.products) {
    const name = String(p.product_name ?? "").trim().toLowerCase();
    if (name && !prodByName.has(name)) prodByName.set(name, p);
  }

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
    const prod = productKey ? prodByName.get(productKey) : undefined;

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
    return {
      ...r,
      room_charges: Number((chg?.room ?? 0).toFixed(2)),
      tax_charges: Number((chg?.tax ?? 0).toFixed(2)),
      other_charges: Number((chg?.other ?? 0).toFixed(2)),
      total_charges: Number((chg?.total ?? 0).toFixed(2)),
      charge_count: chg?.count ?? 0,
      total_collected: Number((pay?.collect ?? 0).toFixed(2)),
      total_deposits: Number((pay?.deposit ?? 0).toFixed(2)),
      total_withdrawals: Number((pay?.withdraw ?? 0).toFixed(2)),
      net_paid: Number((pay?.net ?? 0).toFixed(2)),
      payment_count: pay?.count ?? 0,
      payment_methods: pay && pay.methods.size > 0 ? Array.from(pay.methods).join(", ") : "—",
      shift_names: pay && pay.shifts.size > 0 ? Array.from(pay.shifts).join(", ") : "—",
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

export const DEFAULT_REPORT_TEMPLATES: ReportTemplate[] = [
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
];
