// Where the account lives. Both values are public by design: the rules in tools/account.sql protect the data.
// Only ever put the publishable key here, never a secret or service_role key. Empty means accounts are off.
export const ACCOUNT = { url: '', key: '' };
