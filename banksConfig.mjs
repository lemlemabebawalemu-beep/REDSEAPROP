export const BANKS_CONFIG = [
  {
    id: 'cbe',
    label: 'Commercial Bank of Ethiopia (CBE)',
    fields: [
      { id: 'transactionId', label: 'Transaction ID', required: true, maxLength: 120 },
      { id: 'accountSuffix', label: 'Sender account last 8 digits', required: true, pattern: '^\\d{8}$', maxLength: 8, inputMode: 'numeric' },
    ],
  },
  {
    id: 'telebirr',
    label: 'Telebirr',
    fields: [
      { id: 'transactionId', label: 'Transaction ID', required: true, maxLength: 120 },
    ],
  },
  {
    id: 'boa',
    label: 'Bank of Abyssinia (BOA)',
    fields: [
      { id: 'transactionId', label: 'Transaction ID', required: true, maxLength: 120 },
      { id: 'accountSuffix', label: 'Sender account last 5 digits', required: true, pattern: '^\\d{5}$', maxLength: 5, inputMode: 'numeric' },
    ],
  },
  {
    id: 'awash',
    label: 'Awash Bank',
    fields: [
      { id: 'transactionId', label: 'Transaction ID', required: true, maxLength: 120 },
    ],
  },
  {
    id: 'dashen',
    label: 'Dashen Bank',
    fields: [
      { id: 'transactionId', label: 'Transaction ID', required: true, maxLength: 120 },
    ],
  },
  {
    id: 'cbebirr',
    label: 'CBE Birr',
    fields: [
      { id: 'transactionId', label: 'Transaction ID', required: true, maxLength: 120 },
      { id: 'phoneNumber', label: 'Sender phone number', required: true, maxLength: 40, inputMode: 'tel' },
    ],
  },
  {
    id: 'amhara',
    label: 'Amhara Bank',
    fields: [
      { id: 'transactionId', label: 'Transaction ID', required: true, maxLength: 120 },
    ],
  },
]

export function getBankConfig(bankId) {
  return BANKS_CONFIG.find(bank => bank.id === bankId) || null
}
