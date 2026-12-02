export const EXPENSE_CATEGORIES = [
  "Food",
  "Transportation",
  "Salaries",
  "Office rent",
  "Utilities",
  "Software & hosting",
  "Equipment",
  "Marketing",
  "Travel",
  "Tax & fees",
  "Subscriptions",
  "Other",
] as const;

export type FinanceKind = "income" | "expense";

export type FinanceProject = {
  id: string;
  name: string;
};

export type FinanceEntry = {
  id: string;
  projectId: string;
  kind: FinanceKind;
  amount: number;
  occurredOn: string;
  category: string;
  note: string;
};

/** A cost that repeats every month from its start date until it is stopped. */
export type FinanceSubscription = {
  id: string;
  name: string;
  amount: number;
  startedOn: string;
  endedOn: string;
  note: string;
};
