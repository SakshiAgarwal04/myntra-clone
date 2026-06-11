import axios from "axios";
import { API_BASE } from "@/utils/api";

export type TransactionRecord = {
  _id: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  status: string;
  invoiceId: string;
  createdAt: string;
};

export type TransactionsResponse = {
  data: TransactionRecord[];
  total: number;
  page: number;
  limit: number;
};

export async function fetchTransactions(
  userId: string,
  page = 1,
  limit = 10,
  sortBy = "createdAt",
  order: "asc" | "desc" = "desc"
) {
  const response = await axios.get<TransactionsResponse>(
    `${API_BASE}/transactions`,
    {
      params: { userId, page, limit, sortBy, order },
    }
  );
  return response.data;
}

export function getReceiptUrl(transactionId: string) {
  return `${API_BASE}/transactions/${transactionId}/receipt.pdf`;
}
