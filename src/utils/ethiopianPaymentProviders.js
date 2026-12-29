export const ETHIOPIAN_PAYMENT_PROVIDERS = [
  { name: 'Telebirr', type: 'Wallet', chapaSupported: true },
  { name: 'CBE Birr', type: 'Wallet', chapaSupported: true },
  { name: 'Awash Birr', type: 'Wallet', chapaSupported: true },
  { name: 'M-Pesa', type: 'Wallet', chapaSupported: true },
  { name: 'Coopay-Ebirr', type: 'Wallet', chapaSupported: true },
  { name: 'Amole', type: 'Wallet', chapaSupported: true },
  { name: 'Kaafi Ebirr', type: 'Wallet', chapaSupported: false },
  { name: 'Wegagen Ebirr', type: 'Wallet', chapaSupported: false },
  { name: 'NIB Ebirr', type: 'Wallet', chapaSupported: false },
  { name: 'HelloCash', type: 'Wallet', chapaSupported: false },
  { name: 'Ebirr', type: 'Wallet', chapaSupported: false },
  { name: 'LakiPay', type: 'Wallet', chapaSupported: false },
  { name: 'CBE Bank Transfer', type: 'Bank', chapaSupported: true },
  { name: 'Awash Bank', type: 'Bank', chapaSupported: true },
  { name: 'Bank of Abyssinia', type: 'Bank', chapaSupported: true },
  { name: 'Cooperative Bank of Oromia (COOP)', type: 'Bank', chapaSupported: true },
  { name: 'Dashen Bank', type: 'Bank', chapaSupported: false },
  { name: 'Zemen Bank', type: 'Bank', chapaSupported: false },
  { name: 'Wegagen Bank', type: 'Bank', chapaSupported: false },
  { name: 'Bunna Bank', type: 'Bank', chapaSupported: false },
  { name: 'Hibret Bank', type: 'Bank', chapaSupported: false },
  { name: 'Nib International Bank', type: 'Bank', chapaSupported: false },
  { name: 'Amhara Bank', type: 'Bank', chapaSupported: true },
  { name: 'Enat Bank', type: 'Bank', chapaSupported: true },
  { name: 'Abay Bank', type: 'Bank', chapaSupported: false },
  { name: 'Addis International Bank', type: 'Bank', chapaSupported: false },
  { name: 'Lion International Bank', type: 'Bank', chapaSupported: false },
  { name: 'Birhan Bank', type: 'Bank', chapaSupported: false },
  { name: 'Siinqee Bank', type: 'Bank', chapaSupported: false },
  { name: 'Tsedey Bank', type: 'Bank', chapaSupported: false },
  { name: 'Goh Betoch Bank', type: 'Bank', chapaSupported: false },
]

export const CHAPA_SUPPORTED_PAYMENT_METHODS = [
  'Telebirr',
  'CBE Birr',
  'Awash Birr',
  'M-Pesa',
  'Coopay-Ebirr',
  'Amole',
  'Awash Bank',
  'Enat Bank',
  'Amhara Bank',
  'CBE Bank Transfer',
  'Cooperative Bank of Oromia (COOP)',
  'Bank of Abyssinia Card',
  'Credit / debit card',
]

export const VERIFY_ET_SUPPORTED_BANKS = [
  { id: 'cbe', label: 'CBE Bank' },
  { id: 'boa', label: 'Bank of Abyssinia' },
  { id: 'telebirr', label: 'Telebirr' },
  { id: 'mpesa', label: 'M-Pesa' },
  { id: 'cbebirr', label: 'CBE Birr' },
  { id: 'dashen', label: 'Dashen Bank' },
  { id: 'awash', label: 'Awash Bank' },
  { id: 'siinqee', label: 'Siinqee' },
  { id: 'kaafiebirr', label: 'Kaafi Ebirr' },
  { id: 'coopayebirr', label: 'Coopay-Ebirr' },
]

export const VERIFY_ET_FASTPAY_BANKS = {
  'CBE Bank Transfer': 'cbe',
  'Bank of Abyssinia': 'boa',
  Telebirr: 'telebirr',
  'M-Pesa': 'mpesa',
  'CBE Birr': 'cbebirr',
  'Dashen Bank': 'dashen',
  'Awash Bank': 'awash',
  'Siinqee': 'siinqee',
  'Kaafi Ebirr': 'kaafiebirr',
  'Coopay-Ebirr': 'coopayebirr',
}

export const ETHIOPIAN_GATEWAY_PROVIDERS = [
  'Chapa',
  'LakiPay',
  'ArifPay',
  'SantimPay',
  ...ETHIOPIAN_PAYMENT_PROVIDERS.map(provider => provider.name),
]
  .filter((provider, index, providers) => providers.indexOf(provider) === index)
  .map(name => ({
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name,
  }))
